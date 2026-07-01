package auth

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"navisha-learn/internal/database"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

// User represents an authenticated user.
type User struct {
	ID        string     `json:"id"`
	Email     string     `json:"email"`
	Name      string     `json:"name"`
	Picture   *string    `json:"picture,omitempty"`
	CreatedAt time.Time  `json:"created_at"`
	LastLogin *time.Time `json:"last_login,omitempty"`
}

// OAuth config from environment (lazy-loaded after godotenv)
var (
	googleClientID     string
	googleClientSecret string
	googleRedirectURL  string
	frontendBaseURL    string
)

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func loadOAuthConfig() {
	if googleClientID != "" {
		return // already loaded
	}
	// Fallback: try loading .env directly if godotenv didn't run yet
	_ = func() error { /* try load .env from common locations */
		_ = godotenv.Load()                    // cwd
		_ = godotenv.Load(".env")              // explicit
		_ = godotenv.Load("../.env")           // one up
		_ = godotenv.Load("/etc/navisha/.env") // deployed
		return nil
	}()
	googleClientID = os.Getenv("GOOGLE_CLIENT_ID")
	googleClientSecret = os.Getenv("GOOGLE_CLIENT_SECRET")
	googleRedirectURL = getEnv("GOOGLE_REDIRECT_URL", "http://localhost:9200/api/v1/auth/google/callback")
	frontendBaseURL = getEnv("FRONTEND_URL", "http://localhost:3000")
}

// --- Context helpers ---

func SetUser(c *gin.Context, u *User) {
	c.Set("user", u)
}

func GetUser(c *gin.Context) *User {
	u, exists := c.Get("user")
	if !exists {
		return nil
	}
	user, ok := u.(*User)
	if !ok {
		return nil
	}
	return user
}

// GetUserID returns the authenticated user's ID, or empty string if not authenticated.
func GetUserID(c *gin.Context) string {
	user := GetUser(c)
	if user == nil {
		return ""
	}
	return user.ID
}

// --- Token ---

func generateToken() string {
	b := make([]byte, 32)
	rand.Read(b)
	return hex.EncodeToString(b)
}

const sessionCookieName = "navisha_session"

// --- Middleware ---

// AuthMiddleware extracts the authenticated user from the session cookie
// or Authorization: Bearer <token> header.
// It does NOT block unauthenticated requests.
func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		var token string

		// Try Authorization header first
		authHeader := c.GetHeader("Authorization")
		if strings.HasPrefix(authHeader, "Bearer ") {
			token = strings.TrimPrefix(authHeader, "Bearer ")
		}

		// Fallback to cookie
		if token == "" {
			token, _ = c.Cookie(sessionCookieName)
		}

		if token == "" {
			c.Next()
			return
		}

		var userID string
		var expiresAt time.Time
		err := database.DB.QueryRow(
			`SELECT user_id, expires_at FROM sessions WHERE token = $1 AND expires_at > NOW()`,
			token,
		).Scan(&userID, &expiresAt)
		if err != nil {
			c.Next()
			return
		}

		// Fetch user
		var u User
		err = database.DB.QueryRow(
			`SELECT id, email, name, picture, created_at, last_login FROM users WHERE id = $1`,
			userID,
		).Scan(&u.ID, &u.Email, &u.Name, &u.Picture, &u.CreatedAt, &u.LastLogin)
		if err != nil {
			c.Next()
			return
		}

		SetUser(c, &u)
		c.Next()
	}
}

// RequireAuth blocks requests without an authenticated user.
func RequireAuth(c *gin.Context) {
	user := GetUser(c)
	if user == nil {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	c.Next()
}

// --- Helper: create session + set cookie ---

func createSession(c *gin.Context, userID string) (string, error) {
	token := generateToken()
	expiresAt := time.Now().Add(7 * 24 * time.Hour)
	_, err := database.DB.Exec(
		`INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)`,
		token, userID, expiresAt,
	)
	if err != nil {
		return "", err
	}
	secure := c.Request.TLS != nil
	c.SetCookie(sessionCookieName, token, int(7*24*60*60), "/", "", secure, true)
	return token, nil
}

// --- Server-side OAuth: Google Login Redirect ---

// GoogleLoginRedirect redirects the user to Google's OAuth consent screen.
func GoogleLoginRedirect(c *gin.Context) {
	loadOAuthConfig()
	if googleClientID == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "GOOGLE_CLIENT_ID not configured",
			"hint":    "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env or environment variables",
		})
		return
	}

	state := generateToken() // CSRF protection
	authURL := fmt.Sprintf(
		"https://accounts.google.com/o/oauth2/v2/auth?client_id=%s&redirect_uri=%s&response_type=code&scope=email+profile&state=%s",
		url.QueryEscape(googleClientID),
		url.QueryEscape(googleRedirectURL),
		state,
	)

	// Store state in a cookie to verify on callback
	c.SetCookie("oauth_state", state, 600, "/", "", false, true)
	c.Redirect(http.StatusTemporaryRedirect, authURL)
}

// --- Server-side OAuth: Google Callback ---

// GoogleCallback handles the OAuth redirect from Google.
// It exchanges the auth code for tokens, creates/finds the user,
// creates a session, and redirects to the frontend.
func GoogleCallback(c *gin.Context) {
	code := c.Query("code")
	state := c.Query("state")

	if code == "" || state == "" {
		c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"?error=missing_params")
		return
	}

	// Verify state against cookie
	storedState, err := c.Cookie("oauth_state")
	if err != nil || storedState != state {
		c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"?error=invalid_state")
		return
	}
	// Clear state cookie
	c.SetCookie("oauth_state", "", -1, "/", "", false, true)

	// Exchange code for access token
	tokenResp, err := exchangeCodeForToken(code)
	if err != nil {
		c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"?error=token_exchange_failed")
		return
	}

	// Fetch user info from Google
	userInfo, err := fetchGoogleUserInfo(tokenResp.AccessToken)
	if err != nil {
		c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"?error=fetch_user_failed")
		return
	}

	// Upsert user in database
	now := time.Now()
	_, err = database.DB.Exec(`
		INSERT INTO users (id, email, name, picture, created_at, last_login)
		VALUES ($1, $2, $3, $4, $5, $5)
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			picture = COALESCE(EXCLUDED.picture, users.picture),
			last_login = EXCLUDED.last_login
	`, userInfo.Sub, userInfo.Email, userInfo.Name, userInfo.Picture, now)
	if err != nil {
		c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"?error=save_user_failed")
		return
	}

	// Create session
	token, err := createSession(c, userInfo.Sub)
	if err != nil {
		c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"?error=session_failed")
		return
	}

	// Redirect to frontend chapters with token in URL fragment
	c.Redirect(http.StatusTemporaryRedirect, frontendBaseURL+"/chapters#token="+token)
}

// --- Token exchange & user info helpers ---

type tokenResponse struct {
	AccessToken string `json:"access_token"`
	IDToken     string `json:"id_token"`
	ExpiresIn   int    `json:"expires_in"`
	Scope       string `json:"scope"`
	TokenType   string `json:"token_type"`
}

type googleUserInfo struct {
	Sub     string  `json:"sub"`
	Email   string  `json:"email"`
	Name    string  `json:"name"`
	Picture *string `json:"picture"`
}

func exchangeCodeForToken(code string) (*tokenResponse, error) {
	resp, err := http.PostForm("https://oauth2.googleapis.com/token", url.Values{
		"code":          {code},
		"client_id":     {googleClientID},
		"client_secret": {googleClientSecret},
		"redirect_uri":  {googleRedirectURL},
		"grant_type":    {"authorization_code"},
	})
	if err != nil {
		return nil, fmt.Errorf("token exchange request failed: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read token response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("token exchange returned %d: %s", resp.StatusCode, string(body))
	}

	var tr tokenResponse
	if err := json.Unmarshal(body, &tr); err != nil {
		return nil, fmt.Errorf("failed to parse token response: %w", err)
	}
	return &tr, nil
}

func fetchGoogleUserInfo(accessToken string) (*googleUserInfo, error) {
	req, _ := http.NewRequest("GET", "https://www.googleapis.com/oauth2/v3/userinfo", nil)
	req.Header.Set("Authorization", "Bearer "+accessToken)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("user info request failed: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read user info: %w", err)
	}

	var ui googleUserInfo
	if err := json.Unmarshal(body, &ui); err != nil {
		return nil, fmt.Errorf("failed to parse user info: %w", err)
	}
	return &ui, nil
}

// --- Client-side JSON handlers (kept for compatibility) ---

type googleLoginRequest struct {
	Email   string `json:"email" binding:"required"`
	Name    string `json:"name" binding:"required"`
	Sub     string `json:"sub" binding:"required"`
	Picture string `json:"picture"`
}

func GoogleLogin(c *gin.Context) {
	var body googleLoginRequest
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "email, name, and sub are required"})
		return
	}

	now := time.Now()
	_, err := database.DB.Exec(`
		INSERT INTO users (id, email, name, picture, created_at, last_login)
		VALUES ($1, $2, $3, $4, $5, $5)
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			picture = COALESCE(EXCLUDED.picture, users.picture),
			last_login = EXCLUDED.last_login
	`, body.Sub, body.Email, body.Name, body.Picture, now)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save user"})
		return
	}

	token, err := createSession(c, body.Sub)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create session"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user": gin.H{
			"id":    body.Sub,
			"email": body.Email,
			"name":  body.Name,
		},
		"token": token,
	})
}

func Me(c *gin.Context) {
	user := GetUser(c)
	if user == nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "not authenticated"})
		return
	}
	c.JSON(http.StatusOK, user)
}

func Logout(c *gin.Context) {
	token, err := c.Cookie(sessionCookieName)
	if err == nil {
		database.DB.Exec(`DELETE FROM sessions WHERE token = $1`, token)
	}
	c.SetCookie(sessionCookieName, "", -1, "/", "", false, true)
	c.JSON(http.StatusOK, gin.H{"status": "logged_out"})
}

// RegisterRoutes adds auth routes.
func RegisterRoutes(r *gin.RouterGroup) {
	// Server-side OAuth redirect flow
	r.GET("/auth/google/login", GoogleLoginRedirect)
	r.GET("/auth/google/callback", GoogleCallback)

	// Client-side JSON API (One Tap / custom integration)
	r.POST("/auth/google", GoogleLogin)
	r.GET("/auth/me", Me)
	r.POST("/auth/logout", Logout)

	// Debug: check OAuth config status
	r.GET("/auth/config", AuthConfigStatus)
}

func AuthConfigStatus(c *gin.Context) {
	loadOAuthConfig()
	maskedID := ""
	if len(googleClientID) > 8 {
		maskedID = googleClientID[:4] + "..." + googleClientID[len(googleClientID)-4:]
	} else if googleClientID != "" {
		maskedID = "(set but too short)"
	}
	c.JSON(200, gin.H{
		"google_client_id_set":       googleClientID != "",
		"google_client_id_preview":   maskedID,
		"google_client_secret_set":   googleClientSecret != "",
		"redirect_url":               googleRedirectURL,
		"frontend_url":               frontendBaseURL,
	})
}

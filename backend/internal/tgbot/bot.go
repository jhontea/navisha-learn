package tgbot

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/PaulSonOfLars/gotgbot/v2"
	"github.com/PaulSonOfLars/gotgbot/v2/ext"
	"github.com/PaulSonOfLars/gotgbot/v2/ext/handlers"

	"navisha-learn/internal/correction"
)

type Bot struct {
	bot          *gotgbot.Bot
	updater      *ext.Updater
	disp         *ext.Dispatcher
	svc          *correction.Service
	allowedUsers map[int64]bool
}

func New(token string, allowedUsers string, svc *correction.Service) (*Bot, error) {
	b, err := gotgbot.NewBot(token, &gotgbot.BotOpts{
		BotClient: &gotgbot.BaseBotClient{
			Client: http.Client{Timeout: 30 * time.Second},
		},
	})
	if err != nil {
		return nil, fmt.Errorf("failed to create bot: %w", err)
	}

	allowed := make(map[int64]bool)
	for _, s := range strings.Split(allowedUsers, ",") {
		s = strings.TrimSpace(s)
		if s == "" {
			continue
		}
		id, err := strconv.ParseInt(s, 10, 64)
		if err != nil {
			log.Printf("WARN: invalid allowed user ID %q: %v", s, err)
			continue
		}
		allowed[id] = true
	}

	disp := ext.NewDispatcher(&ext.DispatcherOpts{})
	updater := ext.NewUpdater(disp, &ext.UpdaterOpts{})
	return &Bot{bot: b, updater: updater, disp: disp, svc: svc, allowedUsers: allowed}, nil
}

func (b *Bot) Start() {
	b.disp.AddHandler(handlers.NewCommand("correct", b.onCorrect()))

	err := b.updater.StartPolling(b.bot, &ext.PollingOpts{
		DropPendingUpdates: true,
		GetUpdatesOpts: &gotgbot.GetUpdatesOpts{
			Timeout: 10,
		},
	})
	if err != nil {
		log.Printf("tgbot: polling failed: %v", err)
		return
	}

	log.Printf("Telegram bot started: @%s", b.bot.User.Username)
	b.updater.Idle()
}

func (b *Bot) Stop() {
	b.updater.Stop()
}

func (b *Bot) isAllowed(userID int64) bool {
	if len(b.allowedUsers) == 0 {
		return true
	}
	return b.allowedUsers[userID]
}

func (b *Bot) onCorrect() handlers.Response {
	return func(bot *gotgbot.Bot, c *ext.Context) error {
		if !b.isAllowed(c.EffectiveUser.Id) {
			return nil
		}

		text := strings.Join(c.Args(), " ")
		if text == "" {
			_, err := c.EffectiveMessage.Reply(bot, "Send the text you want corrected, e.g.: /correct He go to school", &gotgbot.SendMessageOpts{})
			return err
		}

		if len(text) < 5 {
			_, err := c.EffectiveMessage.Reply(bot, "Text too short. Minimum 5 characters.", &gotgbot.SendMessageOpts{})
			return err
		}
		if len(text) > 2000 {
			_, err := c.EffectiveMessage.Reply(bot, "Text too long. Maximum 2000 characters.", &gotgbot.SendMessageOpts{})
			return err
		}

		_, _ = bot.SendChatAction(c.EffectiveChat.Id, "typing", &gotgbot.SendChatActionOpts{})

		ctx, cancel := context.WithTimeout(context.Background(), 310*time.Second)
		defer cancel()

		result, err := b.svc.Correct(ctx, text, "id")
		if err != nil {
			log.Printf("tgbot: correction failed: %v", err)
			_, replyErr := c.EffectiveMessage.Reply(bot, "Correction service is busy. Please try again.", &gotgbot.SendMessageOpts{})
			return replyErr
		}

		parts := FormatCorrectionResult(result)
		for _, part := range parts {
			_, err := c.EffectiveMessage.Reply(bot, part, &gotgbot.SendMessageOpts{
				ParseMode: "HTML",
			})
			if err != nil {
				log.Printf("tgbot: failed to send message: %v", err)
				break
			}
		}
		return nil
	}
}

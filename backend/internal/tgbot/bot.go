package tgbot

import (
	"context"
	"fmt"
	"log"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/PaulSonOfLars/gotgbot/v2"
	"github.com/PaulSonOfLars/gotgbot/v2/ext"
	"github.com/PaulSonOfLars/gotgbot/v2/ext/handlers"
	"github.com/PaulSonOfLars/gotgbot/v2/ext/handlers/filters/message"

	"navisha-learn/internal/correction"
)

type Bot struct {
	bot          *gotgbot.Bot
	updater      *ext.Updater
	disp         *ext.Dispatcher
	svc          *correction.Service
	allowedUsers map[int64]bool
	pending      map[int64]bool // chat_id → waiting for text
	mu           sync.Mutex
}

func New(token string, allowedUsers string, svc *correction.Service) (*Bot, error) {
	b, err := gotgbot.NewBot(token, &gotgbot.BotOpts{})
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
	return &Bot{bot: b, updater: updater, disp: disp, svc: svc, allowedUsers: allowed, pending: make(map[int64]bool)}, nil
}

func (b *Bot) Start() {
	_, err := b.bot.SetMyCommands([]gotgbot.BotCommand{
		{Command: "correct", Description: "Correct English text"},
		{Command: "start", Description: "Show help"},
	}, nil)
	if err != nil {
		log.Printf("tgbot: setMyCommands failed: %v", err)
	}

	b.disp.AddHandler(handlers.NewCommand("start", b.onStart()))
	b.disp.AddHandler(handlers.NewCommand("correct", b.onCorrect()))
	b.disp.AddHandler(handlers.NewCommand("help", b.onStart()))
	b.disp.AddHandler(handlers.NewMessage(message.Text, b.onText))

	err = b.updater.StartPolling(b.bot, &ext.PollingOpts{
		DropPendingUpdates: true,
		GetUpdatesOpts: &gotgbot.GetUpdatesOpts{
			Timeout: 10,
			RequestOpts: &gotgbot.RequestOpts{
				Timeout: -1, // no timeout — long poll needs it
			},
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

func (b *Bot) onStart() handlers.Response {
	return func(bot *gotgbot.Bot, c *ext.Context) error {
		if !b.isAllowed(c.EffectiveUser.Id) {
			return nil
		}
		_, err := c.EffectiveMessage.Reply(bot,
			"Hi! I can help correct your English text.\n\n"+
				"Usage: /correct &lt;text&gt;\n"+
				"Or just /correct and I'll ask for the text.\n\n"+
				"Example: /correct He go to school yesterday",
			&gotgbot.SendMessageOpts{ParseMode: "HTML"})
		return err
	}
}

func (b *Bot) onCorrect() handlers.Response {
	return func(bot *gotgbot.Bot, c *ext.Context) error {
		if !b.isAllowed(c.EffectiveUser.Id) {
			log.Printf("tgbot: unauthorized user %d tried /correct", c.EffectiveUser.Id)
			return nil
		}

		args := c.Args()
		if len(args) > 1 {
			text := strings.Join(args[1:], " ")
			b.doCorrect(bot, c, text)
			return nil
		}

		b.mu.Lock()
		b.pending[c.EffectiveChat.Id] = true
		b.mu.Unlock()
		_, err := c.EffectiveMessage.Reply(bot, "Send the text you want corrected:", &gotgbot.SendMessageOpts{})
		return err
	}
}

func (b *Bot) onText(bot *gotgbot.Bot, c *ext.Context) error {
	chatID := c.EffectiveChat.Id
	b.mu.Lock()
	waiting := b.pending[chatID]
	if waiting {
		delete(b.pending, chatID)
	}
	b.mu.Unlock()
	if !waiting {
		return nil
	}
	text := c.EffectiveMessage.GetText()
	b.doCorrect(bot, c, text)
	return nil
}

func (b *Bot) doCorrect(bot *gotgbot.Bot, c *ext.Context, text string) {
	if len(text) < 5 {
		_, _ = c.EffectiveMessage.Reply(bot, "Text too short. Minimum 5 characters.", &gotgbot.SendMessageOpts{})
		return
	}
	if len(text) > 2000 {
		_, _ = c.EffectiveMessage.Reply(bot, "Text too long. Maximum 2000 characters.", &gotgbot.SendMessageOpts{})
		return
	}

	log.Printf("tgbot: correcting from user=%d text=%q", c.EffectiveUser.Id, text)
	status, _ := c.EffectiveMessage.Reply(bot, "Processing your correction... This may take up to 5 minutes.", &gotgbot.SendMessageOpts{})

	_, _ = bot.SendChatAction(c.EffectiveChat.Id, "typing", &gotgbot.SendChatActionOpts{})

	ctx, cancel := context.WithTimeout(context.Background(), 310*time.Second)
	defer cancel()

	result, err := b.svc.Correct(ctx, text, "id")
	if err != nil {
		log.Printf("tgbot: correction failed: %v", err)
		_, _ = c.EffectiveMessage.Reply(bot, "Correction service is busy. Please try again.", &gotgbot.SendMessageOpts{})
		return
	}

	if status != nil {
		_, _ = bot.DeleteMessage(c.EffectiveChat.Id, status.MessageId, nil)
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
}

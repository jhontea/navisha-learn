.PHONY: build run test clean

# Backend
backend-build:
	cd backend && go build -o navisha-server.exe cmd/server/main.go

backend-run:
	cd backend && OPENROUTER_API_KEY=$$OPENROUTER_API_KEY PORT=9200 ./navisha-server.exe

backend-test:
	cd backend && go test ./... -v

backend-vet:
	cd backend && go vet ./...

backend-clean:
	rm -f backend/navisha-server.exe backend/navisha-learn.db

# Frontend
frontend-install:
	cd web && npm install

frontend-dev:
	cd web && npm run dev

frontend-build:
	cd web && npm run build

frontend-test:
	cd web && npm test

frontend-lint:
	cd web && npm run lint

# Clean
frontend-clean:
	rm -rf web/.next web/out web/coverage web/tsconfig.tsbuildinfo

# All
build: backend-build frontend-build
clean: backend-clean frontend-clean

test: backend-test frontend-test
run: backend-run frontend-dev

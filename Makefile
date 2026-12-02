.PHONY: build test lint sdk idl devnet-deploy init-platform
build:
	anchor build
idl: build
	npm run sync-idl
test:
	anchor test
lint:
	npm run lint:rust
sdk:
	npm run sdk:typecheck
devnet-deploy:
	anchor deploy --provider.cluster devnet
init-platform:
	ANCHOR_PROVIDER_URL=$${ANCHOR_PROVIDER_URL:-https://api.devnet.solana.com} npx ts-node -P tests/tsconfig.json scripts/init-platform.ts

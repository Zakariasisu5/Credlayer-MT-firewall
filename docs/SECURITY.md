# Security notes

Not audited. Written without compiling or running; review and test before any real use.

## Invariants the code aims to enforce
1. Only `platform_config.authority` can create or update attestations (`has_one`).
2. Scores are 0-100 and classification equals the derived class.
3. Expiry is in the future and within `max_attestation_ttl_secs`.
4. Revoked attestations never pass eligibility and cannot be updated.
5. Alert transitions are limited to New→Under Review, New→Resolved, Under Review→Resolved.
6. Every PDA is validated by seeds + stored bump; alerts must reference the supplied market.
7. Initialization requires the program upgrade authority (no front-running).
8. No lamports, tokens or custody; no CPI out of the program.

## Threats and notes
- **Compromised authority**: can publish false scores. Use a multisig or HSM-backed server signer and rotate with `update_authority`.
- **Compromised admin / upgrade authority**: full control. Use a multisig; consider revoking upgrade authority after audit.
- **Reporter spam**: reporters pay rent for alerts, and admin can deactivate them.
- **Clock**: expiry uses `Clock::unix_timestamp`; boundary is `now >= expires_at` means expired.
- **Open market registration**: anyone can create markets; consumers should check the operator they trust.
- **Evidence integrity**: the hash binds a report but the report's availability is off-chain.

## Before mainnet
Run `cargo clippy`, full test suite, fuzzing (e.g. Trident), independent audit, multisig authorities, and a fresh program keypair.

# iOS cards

How to run one card in the test build of the iOS app, on the simulator or on a device the QA lead chose. Commands run from the repo root.
Rules for every surface: [rules.md](shared/rules.md). Checks for every screen: [screen-checks.md](shared/screen-checks.md).
Only the **main session** drives iOS: one target and one card at a time. A worker returns its iOS cases `blocked`: "iOS is run by the main session". iOS needs a Mac; on another computer every iOS case is `blocked` ("no iOS target").

This page holds only what differs from [Android](android.md). Where a section says "as Android", follow that section and read iOS for Android.

## 1. Before you start

As [Android](android.md#1-before-you-start), with these changes:

- **Live line** with `--surface ios`, and the claim with its own type:

  ```sh
  node tools/claims.mjs claim <CARD> --type ios-device --id <a label for the target> --mode write
  ```

- **The target.** The simulator is the default: `xcrun simctl list devices booted`. A real iPhone is used only when the QA lead chooses it for this run.
- **Protect a personal phone.** Open only the test app and, to read its version, TestFlight. Never open messages, mail, photos or settings. Never read or keep a notification. Never install, update, delete or clear an app. A picture that shows something personal is not kept. The QA lead handles unlock, installation and Apple ID prompts.
- **The build.** Record the target, version and build number at the top of `run.md` and check that the app id is `mobile.iosAppId`. On the simulator: `xcrun simctl listapps booted`. A display name alone is not proof. Unknown or old: every iOS case is `blocked`, "Staging build unknown" or "stale".

## 2. Tools

The `mobile` server of `.mcp.json` reads and taps the simulator. Launch and stop with `xcrun simctl launch booted <app id>` and `xcrun simctl terminate booted <app id>`. A real phone needs a tool the QA lead approved; name it in the result. Off limits: any device nobody chose for this run, and any cloud device.

## 3. Fixtures and actors

As [Android](android.md#3-fixtures-and-actors), sign-in included. Group cases by actor to keep account switches few.

## 4. Design

The design is the one of [Android](android.md#4-design): the same file, `work/<CARD>/cases.mobile.md`, the same tables, with `iOS` or `both` in the Platform column. What differs:

- A case only iOS can show (swipe back, Dynamic Island, Apple Pay sheet) says `iOS` and why, in Preconditions.
- A rule documented for Android is not a rule for iOS unless a row says so.
- Apple Pay, a real push and the App Store go under `Needs a human`.

## 5. Run

As [Android](android.md#5-run). Look also for the home bar and the notch covering a control. A system prompt nobody planned, or an Apple ID request, is the QA lead's: stop and ask.

## 6. Checks

As [Android](android.md#6-checks), with `swipe back` in place of `system back`. A real phone, upright, is one screen size: name its model, and never report a simulated size as that phone. A short skeleton can fall between two looks: write `loading not observable`.

## 7. Evidence

As [Android](android.md#7-evidence). When the target gives no element list, a clean screenshot plus the text you read from it.

## 8. Verdicts

As [Android](android.md#8-verdicts). An iOS result never stands for Android.

## 9. Return

The headings and tables of [Android](android.md#9-return), with `iOS` in the Platform column. The result file is `results/<CARD>.ios.md`. Builds: `iOS: <app id> <version> (<build>), <simulator or device model>, latest test build per <source>`.

## 10. Regression

As on the [web](web.md#10-regression).

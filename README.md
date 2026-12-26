# Unseen for Facebook (Safari, macOS)

A free Safari extension for facebook.com and messenger.com that:

- hides “Seen” in chats
- hides “Typing…”
- lets you view stories anonymously

Each one can be switched off from the toolbar button. Everything is on by default. The extension collects nothing and has no server or account.

Needs macOS 13 or later and Safari 18 or later, on Apple silicon or Intel.

## Install

1. Download `Unseen-for-Facebook.zip` from the [latest release](../../releases/latest), unzip it, and move the app to Applications.
2. Open the app. macOS blocks it the first time because it is not notarized by Apple. Go to **System Settings → Privacy & Security**, scroll down, and click **Open Anyway**.
3. In Safari, choose **Safari → Settings → Advanced** and, at the very bottom, check **Show features for web developers**. This adds a **Developer** tab.
4. Open the **Developer** tab and check **Allow unsigned extensions**.
5. In the **Extensions** tab, check **Unseen for Facebook**, then allow it on facebook.com, messenger.com and fbsbx.com (Facebook's frame for encrypted chats).
6. Reload any open Facebook tabs.

**After quitting Safari, repeat step 4, and step 5 if the extension is off.** Safari clears “Allow unsigned extensions” every time it quits. Only a paid Apple Developer membership removes this step and the warning in step 2.

To use it in private windows, also allow it there in the extension's settings.

## Limits

- It relies on the names of Facebook's internal code, which can change without notice. Check with a second account before relying on it.
- It only covers Safari on this Mac. Reading the same chat in the phone app or another browser still sends “Seen”.
- Chats you read may stay marked unread for you.

## Develop

```sh
node --test   # run the tests
./build.sh    # build the app and build/Unseen-for-Facebook.zip (needs Xcode 27)
```

The extension is in `extension/`; `inject.js` does the blocking.

## Credits

Inspired by the discontinued ESUIT Un Seen for Facebook, preserved in [esuit-extensions-archive](https://github.com/ariedotcodotnz/esuit-extensions-archive). This is a new implementation and contains none of its code. Current Facebook module names were cross-checked against [kiri](https://github.com/rumi-chan/kiri) and [blockseen](https://github.com/huythedev/blockseen).

Not affiliated with Meta or ESUIT.

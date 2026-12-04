# Research: capturing an expense with the camera

Status: research only. Nothing here is built.

## The idea

Take a photo of a receipt, and the app fills in the store, date, and total for a new purchase.
You check it and tap Save.

## Options

| Option                                           | How it works                                                                               | Cost                                                        | Works offline?                | Privacy                                                                                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **A. On the phone (Tesseract.js)**               | A free text-reading library runs inside the app. The photo never leaves the phone.         | Free                                                        | Yes, after the first download | Best: nothing is sent anywhere                                                                                                  |
| **B. Google Cloud Vision**                       | The photo is sent to Google, which returns the text.                                       | First 1,000 photos a month free, then about $1.50 per 1,000 | No                            | Photo goes to Google. Needs a Google Cloud project with billing turned on, and a wider sign-in permission.                      |
| **C. Receipt services (Veryfi, Mindee, Taggun)** | The photo goes to a company that reads receipts and returns store, date, total, and items. | Paid plans; some have small free tiers                      | No                            | Photo goes to another company. Most need a secret key, which a GitHub Pages site cannot hide, so we'd also need a small server. |
| **D. Don't build it**                            | Keep typing purchases by hand.                                                             | Free                                                        | Yes                           | Nothing changes                                                                                                                 |

## Privacy concerns

- Receipts often show the **last 4 card digits**, the **store address**, the **time**, and
  sometimes a **name** or **loyalty number**. Our rules say we must never store card or account
  numbers.
- Any option that keeps or uploads the photo adds risk. If we build this, the app should read
  the photo, keep only the store, date, and total, and then throw the photo away. It should
  never save the photo or send it to the Google Sheet.
- Options B and C send the photo to an outside company, which goes against "trusted and
  narrowly scoped". Option C would also need a server, which we don't have.

## Trade-offs of option A

- **Size:** the text reader plus English data is several megabytes. It would load only when
  someone taps "Scan receipt", so the rest of the app stays fast.
- **Accuracy:** good on clean printed receipts, weaker on crumpled or faded ones. We'd only
  fill in the total and date, and you'd always confirm before saving.
- **Effort:** medium. One new screen (camera + preview), one new dependency, and tests.

## Recommendation

1. **For now, don't build it (option D).** Logging a purchase already takes three fields.
   A camera step probably wouldn't save much time.
2. If you still want it later, build **option A** (on the phone only, photo thrown away after
   reading) as a small trial, and ask before adding Tesseract.js as a dependency.
3. Avoid options B and C. They send receipts to outside companies and need billing or a server.

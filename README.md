# HomeTally · घर का हिसाब

I made HomeTally for my mom so she can check the milk bill at the end of the month without trying to remember which mornings the milk didn’t come.

**[Open HomeTally](https://1krisht.github.io/hometally-diary/)** · [Try it with sample entries](https://1krisht.github.io/hometally-diary/?demo=1)

## दूध का हिसाब

रोज़ जितना दूध आता है, उसकी मात्रा और दाम एक बार भर दें। जिस दिन दूध नहीं आया, **आज नहीं आया** दबाएँ। आधा आया तो **आधा** चुनें। कल की एंट्री बदलनी हो तो कैलेंडर में कल की तारीख़ खोलें।

For a litre of milk at ₹60 a day, a 30-day month starts at ₹1,800. Skip two days and take half a litre on another day, and the bill comes to ₹1,650. If you’ve already paid ₹1,000, the diary shows ₹650 left to pay.

The same calendar handles newspapers, water cans and household help. Tap a date to correct a quantity, pause deliveries for a trip, or share an itemised bill on WhatsApp.

## Keep a copy

The diary stays in the browser you use. Before changing phones or clearing browser data, choose **Settings → Save a backup** (**सेटिंग्स → हिसाब की कॉपी सेव करें**). Keep the file somewhere private. It includes any vendor details you saved.

## Run locally

The ready-to-use app is in `dist/`. With Python 3 installed, run `python3 -m http.server 3000 --directory dist` and open [localhost:3000](http://localhost:3000/). After editing the source, run `python3 assemble.py` to rebuild the page and refresh its offline cache version.

To run the tests with Node.js 24, use `npm ci`, `npx playwright install chromium`, then `npm test`. If Chromium is already installed, set `CHROMIUM_PATH` to its executable instead of downloading it.

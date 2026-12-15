CNC operator board - standalone app
===================================

Same idea as the CNC job board, for operators: pick your own machines, scan the traveler header
photo, type the material location, and show the barcodes. No tool crib codes.
The traveler photo is read on the phone itself and never leaves it. No accounts, no keys.

HOST IT (needs https, or the camera and "install" will not work)
  Put this folder in its own GitHub repository (separate from the job board), then turn on
  Pages: Settings > Pages > Deploy from branch > main > / (root). Netlify Drop also works.

INSTALL ON EACH PHONE
  Android (Chrome or Brave): open the link > menu > Install app.
  iPhone / iPad: open the link in Safari > Share > Add to Home Screen.
  Open it once with a connection. That first open downloads the reader (about 10 MB).

GOOD TO KNOW
  - First open asks which machines you run. Change it later with the My machines button.
    Hiding a machine only affects that phone.
  - Each machine has Scan in (2 barcodes), Scan out (3 barcodes) and All barcodes buttons. Scan one at a time,
    waiting for each prompt, because the system needs a moment between prompts:
      Scan IN:  (1) work order, operation code, employee, machine, Enter, Y   (2) E
      Scan OUT: (1) work order, operation code, employee, machine, Enter      (2) Y   (3) E
    Every Enter is sent as CR+LF. Set the scanner's transmission speed to Low or Very Low.
    The job must be saved on the machine first so it has a work order.
  - Jobs are shared (see SHARED BOARD). Settings and barcode values stay on that phone.
  - Reading is most accurate with the sheet flat, well lit and the header filling the photo.
    Boxes marked CHECK or NOT FOUND need a look before you save.
  - The machine list is written into the app. To add or rename a machine, get a new version.

SHARED BOARD (new)
  Jobs are shared through the free Firebase project "cnc-board". A job saved on any phone, in
  either app, shows on every phone within a second or two. Each job has a Finished tick, on the
  tile and at the top of the machine screen. Anyone can tick or untick it; it shows who and when.
  Saving a new work order on that machine starts it fresh (not finished).
  In this app, ticking Finished asks for the final count. The count is added to Scan out
  (barcode 1 of 3) right after the machine number. Clear job removes it
  for everyone.
  The badge at the top says SHARED · LIVE when connected, OFFLINE · WILL SYNC without signal.
  Settings (employee number, operation code, tool crib, which machines you see) stay per phone.
  Jobs are matched by machine name, so keep the names the same in both apps.

UPDATING LATER
  Replace the changed files, then raise VERSION at the top of sw.js (v8 to v9).

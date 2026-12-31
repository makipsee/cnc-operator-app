CNC operator board - standalone app
===================================

Same idea as the CNC job board, for operators: pick your own machines, scan the traveler header
photo, type the material location, and show the barcodes.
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
  - Each machine has a Scan in/out button (it asks In or Out, in English and Spanish) and an
    Pull tools button. Scan in and Scan out are one
    QR code each (tested Dec 2026). Spaces + Enter inside the code give the system its pause:
      Scan IN:  work order, operation code, employee, machine, Enter, Y, 2 spaces + Enter, E
      Scan OUT: work order, operation code, employee, machine, [final count], Enter,
                1 space + Enter, Y, 1 space + Enter, E
    Every Enter is CR+LF. Keep the scanner's transmission speed on Very Low.
  - Pull tools shows normal (Code 128) barcodes, not QR codes: the tool crib login and password of
    whoever set up the job, then the work order. Setup people share their login in CNC setups,
    Barcodes tab. It is shared scrambled with the shop code, which each phone types once.
    The job must be saved on the machine first so it has a work order.
  - Jobs are shared (see SHARED BOARD). Settings and barcode values stay on that phone.
  - Reading is most accurate with the sheet flat, well lit and the header filling the photo.
    Boxes marked CHECK or NOT FOUND need a look before you save.
  - The phone's back button closes the open machine screen, pop-up or enlarged code. On the board it
    leaves the app as usual. Closing this way does not save what was typed, same as Close.
  - The machine list is written into the app. To add or rename a machine, get a new version.

SHARED BOARD (new)
  Jobs are shared through the free Firebase project "cnc-board". A job saved on any phone, in
  either app, shows on every phone within a second or two. Each job has a Finished tick, on the
  tile and at the top of the machine screen. Anyone can tick or untick it; it shows who and when.
  Saving a new work order on that machine starts it fresh (not finished).
  In this app, ticking Finished asks for the final count. The count is added to Scan out
  right after the machine number.
  Clear job removes it for everyone.
  The badge at the top says SHARED · LIVE when connected, OFFLINE · WILL SYNC without signal.
  Employee names are shared too (CNC setups, Barcodes tab). Do not put names in these files, the site is public.
  Settings (employee number, operation code, shop code, which machines you see) stay per phone.
  Jobs are matched by machine name, so keep the names the same in both apps.

UPDATING LATER
  Replace the changed files, then raise VERSION at the top of sw.js (v10 to v11).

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
  - Each machine shows Scan IN (2 barcodes) and Scan OUT (3 barcodes). Scan them one at a time,
    waiting for each prompt, because the system needs a moment between prompts:
      Scan IN:  (1) work order, operation code, employee, machine, Enter, Y   (2) E
      Scan OUT: (1) work order, operation code, employee, machine, Enter      (2) Y   (3) E
    Every Enter is sent as CR+LF. Set the scanner's transmission speed to Low or Very Low.
    The job must be saved on the machine first so it has a work order.
  - Machines, jobs and barcode values are saved on that phone only.
  - Reading is most accurate with the sheet flat, well lit and the header filling the photo.
    Boxes marked CHECK or NOT FOUND need a look before you save.
  - The machine list is written into the app. To add or rename a machine, get a new version.

UPDATING LATER
  Replace the changed files, then raise VERSION at the top of sw.js (v5 to v6).

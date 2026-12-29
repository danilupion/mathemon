---
'@mathemon/web': patch
---

Forms wait for the page to be ready. Before, one sent too soon was sent by the browser itself, with a child's nickname in
the address. Tapping the keypad also leaves the focus in the box it writes in.

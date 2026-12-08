/** Waits for React to paint the print node, then opens the print dialog. */
export const printNextFrame = () =>
  new Promise<void>(resolve => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        // The class limits printing to the portal only while we print, so
        // Ctrl+P elsewhere in the app still prints the normal page.
        document.body.classList.add('is-printing');
        // Removed after printing. If a browser never fires afterprint the
        // class simply stays; it has no effect on screen.
        const done = () => {
          document.body.classList.remove('is-printing');
          window.removeEventListener('afterprint', done);
        };
        window.addEventListener('afterprint', done);
        window.print();
        resolve();
      })
    );
  });

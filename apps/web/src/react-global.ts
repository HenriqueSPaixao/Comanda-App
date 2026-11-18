import React from 'react';

declare global {
  interface Window {
    React: typeof React;
  }
}

// Os componentes do design system são scripts que usam o React global.
// Este módulo é importado antes deles (ds.ts).
window.React = React;

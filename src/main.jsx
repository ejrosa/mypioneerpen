import React from 'react';
import ReactDOM from 'react-dom/client';
import PioneerLetterWizard from './pioneer-letter-wizard.jsx';
import { initNativeShell } from './platform.js';

initNativeShell();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <PioneerLetterWizard />
  </React.StrictMode>
);

/// <reference types="electron-vite/node" />

// Fichier lu tel quel (texte) par Vite au moment de la compilation.
declare module '*?raw' {
  const text: string;
  export default text;
}

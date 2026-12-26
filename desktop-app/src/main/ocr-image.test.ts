import { describe, expect, it } from 'vitest';
import {
  cropPart,
  darkToLight,
  enlarge,
  keepWord,
  missedParts,
  textFromParagraphs,
  toGray,
  toPgm,
  zoomFor,
  type GrayImage,
  type OcrWord
} from './ocr-image';

const gray = (width: number, height: number, fill: number): GrayImage => ({
  width,
  height,
  data: new Uint8Array(width * height).fill(fill)
});
const rect = (img: GrayImage, x0: number, y0: number, x1: number, y1: number, v: number): void => {
  for (let y = y0; y < y1; y++) img.data.fill(v, y * img.width + x0, y * img.width + x1);
};
const word = (text: string, confidence: number, x0: number, y0 = 0): OcrWord => ({
  text,
  confidence,
  bbox: { x0, y0, x1: x0 + 30, y1: y0 + 20 }
});

describe("préparation de l'image avant la lecture", () => {
  it('passe en gris dans le bon ordre des couleurs', () => {
    const bgraRed = new Uint8Array([0, 0, 255, 255]);
    expect(toGray(bgraRed, 1, 1, 'bgra').data[0]).toBe(76);
    expect(toGray(bgraRed, 1, 1, 'rgba').data[0]).toBe(28);
  });

  it('retourne un fond foncé, laisse un fond clair', () => {
    expect(darkToLight(gray(4, 4, 30)).data[0]).toBe(225);
    expect(darkToLight(gray(4, 4, 230)).data[0]).toBe(230);
  });

  it('agrandit moins un écran à 150 %, et pas au-delà de la limite', () => {
    expect(zoomFor(400, 100, 1)).toBe(3);
    expect(zoomFor(400, 100, 1.5)).toBe(2);
    expect(zoomFor(400, 100, 3)).toBe(1);
    expect(zoomFor(2560, 1440, 1)).toBe(1);
  });

  it('agrandit sans déborder et garde les aplats', () => {
    const img = gray(5, 4, 255);
    rect(img, 2, 0, 3, 4, 0);
    const big = enlarge(img, 3);
    expect([big.width, big.height]).toEqual([15, 12]);
    expect(big.data[0]).toBe(255);
    expect(big.data[7]).toBe(0);
  });

  it('écrit un PGM que Tesseract sait lire', () => {
    const pgm = toPgm(gray(3, 2, 7));
    expect(pgm.subarray(0, 11).toString('ascii')).toBe('P5\n3 2\n255\n');
    expect(pgm.length).toBe(11 + 6);
  });
});

describe('morceaux oubliés (boutons colorés)', () => {
  it('trouve un bouton foncé non lu, ignore ce qui est déjà lu et les icônes carrées', () => {
    const img = gray(300, 120, 255);
    rect(img, 10, 10, 200, 40, 0); // ligne déjà lue
    rect(img, 10, 70, 40, 100, 0); // icône carrée
    rect(img, 150, 70, 280, 100, 80); // bouton bleu
    const parts = missedParts(img, [{ x0: 10, y0: 10, x1: 200, y1: 40 }], 1);
    expect(parts).toEqual([{ x0: 150, y0: 70, x1: 280, y1: 100 }]);
    const crop = cropPart(img, parts[0], 1);
    expect([crop.x, crop.y]).toEqual([146, 66]);
    // le bouton foncé est retourné : fond clair pour Tesseract
    expect(crop.image.data[(10 * crop.image.width) + 20]).toBe(175);
  });
});

describe('remise en forme du texte', () => {
  it('écarte les icônes au bord et les signes douteux, garde les vrais mots courts', () => {
    const line = [word('@', 90, 0), word('à', 85, 40), word('a', 12, 80), word('Activé', 96, 120), word('©', 60, 160)];
    expect(line.filter(keepWord).map((w) => w.text)).toEqual(['à', 'Activé']);
  });

  it('une ligne par ligne, une ligne vide entre paragraphes, boutons remis à leur place', () => {
    const paragraphs = [
      { lines: [{ words: [word('Impossible', 96, 0, 0), word("d'ouvrir", 95, 40, 0)] }] },
      { lines: [{ words: [word('Réessayer', 92, 0, 100)] }] }
    ];
    const extra = [
      { words: [word('Annuler', 90, 200, 102)] }, // même rangée que Réessayer
      { words: [word("d'ouvrir", 90, 40, 0)] }, // déjà lu : pas répété
      { words: [word('flou', 40, 0, 50)] } // peu sûr : écarté
    ];
    expect(textFromParagraphs(paragraphs, extra)).toBe("Impossible d'ouvrir\n\nRéessayer Annuler");
  });
});

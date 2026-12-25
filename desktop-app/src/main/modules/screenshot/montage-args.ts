import { pieceLength, type MontageExport, type MontageSource, type Piece } from '../../../common/montage';

/** Mêmes limites que l'enregistrement d'une zone en GIF. */
const GIF_WIDTH = 960;
const GIF_FPS = 12;
const VIDEO_FPS = 30;

/** Taille de l'image dans la sortie de FFmpeg (« Video: h264 …, 1280x720 [SAR… »). */
export function readSize(text: string): { width: number; height: number } | null {
  const match = /Video:.*?[ ,](\d{2,5})x(\d{2,5})/.exec(text);
  return match ? { width: Number(match[1]), height: Number(match[2]) } : null;
}

/** Arguments de FFmpeg pour assembler les morceaux dans `target`. */
export function montageArgs(
  pieces: Piece[],
  sources: Map<string, MontageSource & { file: string }>,
  options: Pick<MontageExport, 'format' | 'sound'>,
  target: string
): string[] {
  const used = [...new Set(pieces.map((p) => p.source))].map((id) => sources.get(id)!);
  // Le premier morceau donne la taille ; les autres y sont ajustés sans déformer.
  const first = sources.get(pieces[0].source)!;
  const gif = options.format === 'gif';
  const zoom = gif ? Math.min(1, GIF_WIDTH / first.width) : 1;
  const even = (n: number): number => Math.max(2, Math.round((n * zoom) / 2) * 2);
  const [w, h] = [even(first.width), even(first.height)];
  const sound = !gif && options.sound && used.some((s) => s.sound);
  const graph: string[] = [];
  pieces.forEach((piece, i) => {
    const input = used.findIndex((s) => s.id === piece.source);
    graph.push(
      `[${input}:v]trim=start=${piece.start}:end=${piece.end},setpts=PTS-STARTPTS,` +
        `fps=${gif ? GIF_FPS : VIDEO_FPS},scale=${w}:${h}:force_original_aspect_ratio=decrease:flags=lanczos,` +
        `pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v${i}]`
    );
    if (!sound) return;
    const length = pieceLength(piece).toFixed(3);
    graph.push(
      used[input].sound
        ? `[${input}:a]atrim=start=${piece.start}:end=${piece.end},asetpts=PTS-STARTPTS,` +
            `aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${length}[a${i}]`
        : `anullsrc=r=48000:cl=stereo,atrim=0:${length}[a${i}]`
    );
  });
  const labels = pieces.map((_, i) => `[v${i}]${sound ? `[a${i}]` : ''}`).join('');
  graph.push(`${labels}concat=n=${pieces.length}:v=1:a=${sound ? 1 : 0}[v]${sound ? '[a]' : ''}`);
  if (gif) graph.push('[v]split[g][p];[p]palettegen=stats_mode=diff[pal];[g][pal]paletteuse=dither=bayer:bayer_scale=4[out]');
  return [
    '-hide_banner', '-nostdin', '-y',
    ...used.flatMap((s) => ['-i', s.file]),
    '-filter_complex', graph.join(';'),
    '-map', gif ? '[out]' : '[v]',
    ...(gif
      ? ['-loop', '0', '-f', 'gif']
      : [
          ...(sound ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '160k'] : []),
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-movflags', '+faststart', '-f', 'mp4'
        ]),
    target
  ];
}

export async function captureRecapPage(frame: HTMLIFrameElement): Promise<Blob> {
  const node = frame.contentDocument?.querySelector<HTMLElement>('#story');
  if (!node) throw new Error('Story is unavailable');
  const { domToBlob } = await import('modern-screenshot');
  const width = node.clientWidth;
  const height = node.clientHeight;
  return domToBlob(node, { width, height, scale: 1080 / width, backgroundColor: '#1b1b1b', filter: node => node.nodeType !== 1 || !(node as Element).classList.contains('exclude-event') });
}

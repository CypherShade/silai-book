// Button text for moving a piece to its next status [C]

export function moveLabel(from: string, to: string): string {
  if (to === 'cutting') return 'Start cutting';
  if (to === 'stitching') return from === 'alteration_requested' ? 'Start alteration' : 'Start stitching';
  if (to === 'ready') return 'Mark ready';
  if (to === 'alteration_requested') return 'Send back for alteration';
  return to;
}

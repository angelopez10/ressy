import { cn } from '@/lib/utils';

/** Título de sección de la landing, alineado a la izquierda como el resto del contenido. */
export function SectionHeading({ title, className }: { title: string; className?: string }) {
  return <h2 className={cn('text-h2 text-ink max-w-[18ch] text-balance', className)}>{title}</h2>;
}

import { DocumentIcon } from "./document-icon";

export function CoverArt({ icon }: { icon: string }) {
  return (
    <div className="cover-art" aria-hidden="true">
      <div className="cover-book cover-book-back" />
      <div className="cover-book cover-book-front">
        <DocumentIcon icon={icon} size={48} />
        <span className="cover-book-rule" />
      </div>
    </div>
  );
}

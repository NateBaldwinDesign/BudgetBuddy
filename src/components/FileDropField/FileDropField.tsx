import { Upload } from 'lucide-react';
import { useId } from 'react';
import { DropZone, FileTrigger, isFileDropItem, type DropZoneProps } from 'react-aria-components';
import { Button } from '../Button';
import './FileDropField.css';

type DropEvent = Parameters<NonNullable<DropZoneProps['onDrop']>>[0];

export interface FileDropFieldProps {
  label: string;
  description?: string;
  /** File types to allow, e.g. [".csv", "text/csv"]. */
  acceptedFileTypes?: readonly string[];
  allowsMultiple?: boolean;
  onFiles: (files: File[]) => void;
  errorMessage?: string;
}

/** Drop files here or choose them with a button. Built on React Aria DropZone and FileTrigger. */
export function FileDropField({
  label,
  description,
  acceptedFileTypes,
  allowsMultiple = true,
  onFiles,
  errorMessage,
}: FileDropFieldProps) {
  const labelId = useId();
  const handleDrop = async (event: DropEvent) => {
    const files = await Promise.all(
      event.items.filter(isFileDropItem).map((item) => item.getFile()),
    );
    if (files.length > 0) onFiles(allowsMultiple ? files : files.slice(0, 1));
  };

  return (
    <DropZone
      className={`file-drop-field${errorMessage ? ' file-drop-field--error' : ''}`}
      aria-labelledby={labelId}
      onDrop={(event) => void handleDrop(event)}
    >
      <Upload aria-hidden size={28} />
      <span id={labelId} className="file-drop-field__label">
        {label}
      </span>
      {description && <span className="file-drop-field__description">{description}</span>}
      <FileTrigger
        acceptedFileTypes={acceptedFileTypes ? [...acceptedFileTypes] : undefined}
        allowsMultiple={allowsMultiple}
        onSelect={(fileList) => fileList && onFiles([...fileList])}
      >
        <Button variant="secondary">Choose files</Button>
      </FileTrigger>
      {errorMessage && (
        <span className="file-drop-field__error" role="alert">
          {errorMessage}
        </span>
      )}
    </DropZone>
  );
}

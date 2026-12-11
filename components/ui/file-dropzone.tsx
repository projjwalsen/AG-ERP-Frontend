"use client";

import * as React from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_BYTES,
  isAttachmentTooLarge,
} from "@/lib/openAttachment";

const ALLOWED_EXTENSIONS = [".pdf", ".xlsx", ".xls"];

function hasAllowedExtension(file: File): boolean {
  const name = file.name.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export interface FileDropzoneProps {
  id?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  onError?: (message: string) => void;
  accept?: string;
  maxBytes?: number;
  helperText?: string;
  className?: string;
  disabled?: boolean;
}

export function FileDropzone({
  id = "file-dropzone",
  value,
  onChange,
  onError,
  accept = ATTACHMENT_ACCEPT,
  maxBytes = ATTACHMENT_MAX_BYTES,
  helperText = "Optional. Max 10MB. PDF or Excel (.xlsx / .xls).",
  className,
  disabled = false,
}: FileDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);

  const pickFile = (file: File | null) => {
    if (!file) {
      onChange(null);
      return;
    }
    if (!hasAllowedExtension(file)) {
      onError?.("Only PDF or Excel (.xlsx/.xls) files are allowed");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (file.size > maxBytes || isAttachmentTooLarge(file)) {
      onError?.("Attachment must be 10MB or smaller");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    onChange(file);
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;
    setDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files?.[0] ?? null;
    pickFile(file);
  };

  const clearFile = () => {
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-6 py-8 text-center transition-colors",
          dragging
            ? "border-green-500 bg-green-50/60"
            : "border-gray-200 hover:border-gray-300",
          disabled && "pointer-events-none opacity-60"
        )}
      >
        <div
          className={cn(
            "mb-3 flex h-12 w-12 items-center justify-center rounded-full",
            dragging ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
          )}
        >
          <Paperclip className="h-5 w-5" />
        </div>

        <p className="text-base font-medium text-gray-700">
          Drag &amp; Drop files here
        </p>
        <p className="mt-1 text-sm text-gray-400">or if you prefer</p>

        <Button
          type="button"
          className="mt-4 gap-2"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <Paperclip className="h-4 w-4" />
          Choose files to upload
        </Button>

        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          className="hidden"
          disabled={disabled}
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            pickFile(file);
          }}
        />

        {value ? (
          <div className="mt-5 flex w-full max-w-md items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white text-green-700">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">
                {value.name}
              </p>
              <p className="text-xs text-gray-500">
                {(value.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-gray-500 hover:text-red-600"
              onClick={clearFile}
              title="Remove file"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <p className="mt-4 text-xs text-gray-400">{helperText}</p>
        )}
      </div>
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { Camera as CameraIcon, Images, X } from "lucide-react";
import { Camera, MediaTypeSelection } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";

interface PhotoPickerProps {
  label: string;
  onSelect: (file: File) => void;
  onError: (message: string) => void;
}

function isPermissionGranted(value: string): boolean {
  return value === "granted" || value === "limited";
}

async function mediaToFile(webPath: string, format: string): Promise<File> {
  const response = await fetch(webPath);
  if (!response.ok) throw new Error("No se pudo leer la imagen seleccionada.");
  const blob = await response.blob();
  const extension = format.toLowerCase() === "png" ? "png" : "jpg";
  const type = blob.type || (extension === "png" ? "image/png" : "image/jpeg");
  return new File([blob], `kino-${Date.now()}.${extension}`, { type });
}

export function PhotoPicker({ label, onSelect, onError }: PhotoPickerProps) {
  const [open, setOpen] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const selectFile = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      onError("Elige una imagen JPEG, PNG o WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onError("La foto no puede superar los 10 MB.");
      return;
    }
    onSelect(file);
    setOpen(false);
  };

  const chooseNative = async (source: "camera" | "gallery") => {
    try {
      const permission = source === "camera" ? "camera" : "photos";
      let permissions = await Camera.checkPermissions();
      if (!isPermissionGranted(permissions[permission])) {
        permissions = await Camera.requestPermissions({ permissions: [permission] });
      }
      if (!isPermissionGranted(permissions[permission])) {
        onError(source === "camera"
          ? "Se necesita permiso de cámara para tomar una foto."
          : "Se necesita permiso para elegir una foto de la galería.");
        return;
      }

      if (source === "camera") {
        const result = await Camera.takePhoto({ quality: 85, targetWidth: 1600, targetHeight: 1600 });
        if (!result.webPath) throw new Error("La cámara no devolvió una ruta de imagen.");
        selectFile(await mediaToFile(result.webPath, result.metadata?.format || "jpg"));
      } else {
        const { results } = await Camera.chooseFromGallery({
          mediaType: MediaTypeSelection.Photo,
          allowMultipleSelection: false,
        });
        const result = results[0];
        if (!result) return;
        if (!result.webPath) throw new Error("La galería no devolvió una ruta de imagen.");
        selectFile(await mediaToFile(result.webPath, result.metadata?.format || "jpg"));
      }
    } catch (error) {
      if (error instanceof Error && /cancel/i.test(error.message)) return;
      onError(error instanceof Error ? `No se pudo obtener la foto: ${error.message}` : "No se pudo obtener la foto.");
    }
  };

  return (
    <>
      <button type="button" className="button-outline photo-picker-trigger" onClick={() => setOpen(true)}>
        <Images size={17} /> {label}
      </button>
      {open && (
        <div className="sheet-backdrop photo-picker-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <section className="bottom-sheet photo-picker-sheet" role="dialog" aria-modal="true" aria-labelledby="photo-picker-title" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-top"><div className="sheet-handle" /><button type="button" className="icon-button" aria-label="Cerrar" onClick={() => setOpen(false)}><X size={18} /></button></div>
            <h2 id="photo-picker-title">Agregar una foto</h2>
            {Capacitor.isNativePlatform() ? (
              <>
                <button type="button" className="button-outline" onClick={() => void chooseNative("camera")}><CameraIcon size={17} /> Tomar foto ahora</button>
                <button type="button" className="button-outline" onClick={() => void chooseNative("gallery")}><Images size={17} /> Elegir de la galería</button>
              </>
            ) : (
              <>
                <button type="button" className="button-outline" onClick={() => cameraInput.current?.click()}><CameraIcon size={17} /> Tomar foto ahora</button>
                <button type="button" className="button-outline" onClick={() => galleryInput.current?.click()}><Images size={17} /> Elegir de la galería</button>
                <input ref={cameraInput} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => { const file = event.target.files?.[0]; if (file) selectFile(file); event.target.value = ""; }} />
                <input ref={galleryInput} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) selectFile(file); event.target.value = ""; }} />
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}

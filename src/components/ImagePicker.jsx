import { useState } from "react";

// Уменьшаем фото в браузере, чтобы его можно было хранить вместе с анкетой.
function prepareImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.match(/^image\/(jpeg|png|webp)$/)) {
      reject(new Error("Выберите JPEG, PNG или WebP."));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("Исходное фото должно быть меньше 8 МБ."));
      return;
    }

    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Браузер не смог обработать изображение.");
        for (const [limit, quality] of [[1200, 0.8], [900, 0.7], [700, 0.6]]) {
          const scale = Math.min(1, limit / Math.max(image.width, image.height));
          canvas.width = Math.round(image.width * scale);
          canvas.height = Math.round(image.height * scale);
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const result = canvas.toDataURL("image/jpeg", quality);
          if (result.length <= 600000) {
            resolve(result);
            return;
          }
        }
        reject(new Error("Не удалось уменьшить фото до 450 КБ. Выберите другое."));
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Не удалось открыть файл изображения."));
    };
    image.src = objectUrl;
  });
}

export default function ImagePicker({ label, value, onChange }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function choose(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      onChange(await prepareImage(file));
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  return (
    <div className="image-picker field-full">
      <label className="field">
        <span>{label}</span>
        <input className="input image-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} disabled={busy} />
      </label>
      <small>JPEG, PNG или WebP. Фото уменьшится перед сохранением.</small>
      {busy && <p role="status">Обрабатываем фото…</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {value && <div className="image-preview"><img src={value} alt="Предпросмотр выбранного фото" /><button type="button" className="button button-quiet button-small" onClick={() => onChange(null)}>Убрать фото</button></div>}
    </div>
  );
}

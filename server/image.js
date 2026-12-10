// Принимаем только небольшие изображения, созданные формой сайта.
export function validImage(value) {
  return value === null || (
    typeof value === "string" &&
    value.length <= 600000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

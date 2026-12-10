export default function UserAvatar({ name, image, large = false }) {
  const initials = String(name || "HM").split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  if (image) return <img className={large ? "profile-avatar" : "avatar"} src={image} alt={`Фото: ${name}`} />;
  return <div className={large ? "profile-monogram" : "avatar avatar-fallback"} aria-label={`Аватар: ${name}`}>{initials}</div>;
}

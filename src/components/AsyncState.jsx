export function LoadingState({ text = "Загружаем данные" }) {
  return (
    <div className="loading-state" role="status">
      <span className="loading-line" />
      <span className="loading-line short" />
      <span className="skip-link">{text}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="empty-state" role="alert">
      <h2>Не удалось загрузить данные</h2>
      <p>{message}</p>
      {onRetry && (
        <button className="button button-primary" type="button" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}

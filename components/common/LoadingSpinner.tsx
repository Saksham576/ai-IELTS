export default function LoadingSpinner({ busy, error, cancel }: {
  busy: boolean; error: string; cancel: () => void;
}) {
  if (error) return <p role="alert">{error}</p>;
  return busy && (
    <div className="row my-4 justify-center">
      <span role="status" className="row">
        <span aria-hidden="true" className="h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent motion-safe:animate-spin" />
        正在加载…
      </span>
      <button className="secondary" onClick={cancel}>取消请求</button>
    </div>
  );
}

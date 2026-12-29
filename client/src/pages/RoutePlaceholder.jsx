export default function RoutePlaceholder({ path, roles }) {
  return (
    <h1>
      {path} — {roles.join(', ')}
    </h1>
  );
}

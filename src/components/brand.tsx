export function Brand({ className = "" }: { className?: string }) {
  return (
    <span className={`my-food ${className}`}>
      <img src="/my-food-symbol.svg" alt="" width="46" height="42" />
      <span>My Food</span>
    </span>
  );
}

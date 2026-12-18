export default function Loading() {
  return (
    <div className="container-page py-8">
      <div className="skeleton mb-5 h-4 w-72 rounded" />
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="grid gap-6 xl:grid-cols-2">
          <div className="skeleton aspect-square rounded-3xl" />
          <div className="space-y-3">
            <div className="skeleton h-6 w-32 rounded-full" />
            <div className="skeleton h-9 w-full rounded-lg" />
            <div className="skeleton h-5 w-3/4 rounded" />
            <div className="skeleton h-4 w-1/2 rounded" />
          </div>
        </div>
        <div className="skeleton h-96 rounded-3xl" />
      </div>
    </div>
  );
}

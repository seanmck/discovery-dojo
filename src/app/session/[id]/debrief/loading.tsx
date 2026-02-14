import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function DebriefLoading() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-28" />
      </div>

      <Skeleton className="mb-8 h-9 w-56" />

      <div className="space-y-6">
        {/* Overall score */}
        <Card>
          <CardHeader className="items-center">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-16 w-20" />
            <Skeleton className="h-4 w-16" />
          </CardHeader>
        </Card>

        {/* Dimensions */}
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-6 w-12" />
                </div>
                <Skeleton className="h-2 w-full" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-12 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

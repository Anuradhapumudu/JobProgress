import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BookingWizard } from "@/components/booking-wizard";
import { JobHistoryScreen } from "@/components/job-history-screen";
import { ReviewOverlay } from "@/components/review-overlay";
import { ServiceProgressScreen } from "@/components/service-progress-screen";
import { fetchPublicJobHistory } from "@/lib/job-history";
import {
  appRouteParams,
  CompletedJobError,
  fetchServiceJob,
  type AppMode,
} from "@/lib/service-progress";
import { useWorkrooTheme } from "@/lib/theme";

const queryClient = new QueryClient();

type ParsedParams = {
  code: string;
  token: string;
  tenant: string;
  mode: AppMode;
  slug: string;
  jobId: string;
  name: string;
};

function AppContent() {
  const [params, setParams] = useState<ParsedParams | null>(null);
  const { theme, toggleTheme, logoSrc } = useWorkrooTheme();

  useEffect(() => {
    setParams(appRouteParams(window.location.search));
  }, []);

  const isBooking = params?.mode === "booking";
  const isReview = params?.mode === "review";
  const isHistory = params?.mode === "history";

  const query = useQuery({
    queryKey: ["service-progress", params?.code, params?.tenant],
    queryFn: ({ signal }) => fetchServiceJob(params?.code ?? "", params?.tenant ?? "", signal),
    enabled: Boolean(params && !isBooking && !isHistory && params.code),
    retry: false,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const historyQuery = useQuery({
    queryKey: ["public-job-history", params?.token, params?.tenant],
    queryFn: ({ signal }) =>
      fetchPublicJobHistory(params?.token ?? "", params?.tenant ?? "", signal),
    enabled: Boolean(params && isHistory && params.token),
    retry: false,
  });

  if (isBooking && params) {
    return (
      <BookingWizard
        slug={params.slug}
        theme={theme}
        logoSrc={logoSrc}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (isHistory && params) {
    const missingTokenError = !params.token ? "Missing share token in the URL." : null;
    const historyError =
      missingTokenError ?? (historyQuery.isError ? historyQuery.error.message : null);
    return (
      <JobHistoryScreen
        history={historyQuery.data ?? null}
        loading={Boolean(params.token && historyQuery.isPending)}
        error={historyError}
        theme={theme}
        logoSrc={logoSrc}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const missingCodeError =
    params !== null && !isReview && !params.code ? "Missing required URL parameter (code)" : null;
  const isCompletedNotice = query.isError && query.error instanceof CompletedJobError;
  const error =
    missingCodeError ?? (!isCompletedNotice && query.isError ? query.error.message : null);

  return (
    <>
      <ServiceProgressScreen
        key={query.data?.code ?? "loading"}
        job={query.data ?? null}
        completedNotice={isCompletedNotice}
        loading={params === null || Boolean(params.code && query.isPending)}
        error={error}
        refreshing={query.isFetching}
        onRefresh={
          params?.code
            ? () => {
                void query.refetch();
              }
            : undefined
        }
        theme={theme}
        logoSrc={logoSrc}
        onToggleTheme={toggleTheme}
        blurred={isReview}
      />
      {isReview && params && <ReviewOverlay code={params.code} tenant={params.tenant} />}
    </>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}

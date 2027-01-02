'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  ApiClientError,
  authApi,
  catalogApi,
  demoApi,
  plansApi,
} from '@/frontend/api-client';
import { clearLocalGateDecisions } from '@/frontend/agent-adapter';
import type {
  Brand,
  City,
  DemoResetResult,
  PlanDetail,
  PlanRow,
  ProductWithDocuments,
  SessionUser,
} from '@/frontend/types';

export interface WorkspaceContextValue {
  user: SessionUser | null;
  brand: Brand | null;
  cities: City[];
  products: ProductWithDocuments[];
  plans: PlanRow[];
  selectedPlanId: string | null;
  planDetail: PlanDetail | null;
  loading: boolean;
  planLoading: boolean;
  error: unknown;
  planError: unknown;
  selectPlan: (planId: string) => void;
  refreshAll: (preferredPlanId?: string) => Promise<void>;
  refreshCurrentPlan: () => Promise<void>;
  resetDemo: () => Promise<DemoResetResult>;
  logout: () => Promise<void>;
}

const WorkspaceContext = React.createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [brand, setBrand] = React.useState<Brand | null>(null);
  const [cities, setCities] = React.useState<City[]>([]);
  const [products, setProducts] = React.useState<ProductWithDocuments[]>([]);
  const [plans, setPlans] = React.useState<PlanRow[]>([]);
  const [selectedPlanId, setSelectedPlanId] = React.useState<string | null>(null);
  const [planDetail, setPlanDetail] = React.useState<PlanDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [planLoading, setPlanLoading] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);
  const [planError, setPlanError] = React.useState<unknown>(null);

  const loadPlanDetail = React.useCallback(
    async (planId: string | null) => {
      if (!planId) {
        setPlanDetail(null);
        setPlanError(null);
        return;
      }
      setPlanLoading(true);
      setPlanError(null);
      try {
        const detail = await plansApi.getDetail(planId);
        setPlanDetail(detail);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          router.replace('/login');
          return;
        }
        setPlanError(err);
        setPlanDetail(null);
      } finally {
        setPlanLoading(false);
      }
    },
    [router],
  );

  const refreshAll = React.useCallback(
    async (preferredPlanId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const currentUser = await authApi.me();
        setUser(currentUser);

        const [brandRes, citiesRes, productsRes, plansRes] = await Promise.all([
          catalogApi.getBrand(),
          catalogApi.getCities(),
          catalogApi.getProducts(),
          plansApi.list(),
        ]);

        setBrand(brandRes);
        setCities(citiesRes);
        setProducts(productsRes);
        setPlans(plansRes);

        const nextPlanId =
          preferredPlanId && plansRes.some((p) => p.id === preferredPlanId)
            ? preferredPlanId
            : selectedPlanId && plansRes.some((p) => p.id === selectedPlanId)
              ? selectedPlanId
              : plansRes[0]?.id ?? null;

        setSelectedPlanId(nextPlanId);
        await loadPlanDetail(nextPlanId);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          setUser(null);
          router.replace('/login');
          return;
        }
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [loadPlanDetail, router, selectedPlanId],
  );

  React.useEffect(() => {
    void refreshAll();
    // Hanya jalankan saat mount awal App Shell
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectPlan = React.useCallback(
    (planId: string) => {
      setSelectedPlanId(planId);
      void loadPlanDetail(planId);
    },
    [loadPlanDetail],
  );

  const refreshCurrentPlan = React.useCallback(async () => {
    await loadPlanDetail(selectedPlanId);
  }, [loadPlanDetail, selectedPlanId]);

  const resetDemo = React.useCallback(async () => {
    const result = await demoApi.reset();
    clearLocalGateDecisions();
    await refreshAll();
    return result;
  }, [refreshAll]);

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // tetap arahkan ke login jika sesi sudah kedaluwarsa
    } finally {
      clearLocalGateDecisions();
      setUser(null);
      router.replace('/login');
    }
  }, [router]);

  const value = React.useMemo<WorkspaceContextValue>(
    () => ({
      user,
      brand,
      cities,
      products,
      plans,
      selectedPlanId,
      planDetail,
      loading,
      planLoading,
      error,
      planError,
      selectPlan,
      refreshAll,
      refreshCurrentPlan,
      resetDemo,
      logout,
    }),
    [
      user,
      brand,
      cities,
      products,
      plans,
      selectedPlanId,
      planDetail,
      loading,
      planLoading,
      error,
      planError,
      selectPlan,
      refreshAll,
      refreshCurrentPlan,
      resetDemo,
      logout,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = React.useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace harus dipakai di dalam WorkspaceProvider.');
  }
  return ctx;
}

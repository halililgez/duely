import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Girişsiz erişilebilir sayfa */
    public?: boolean
    /** Başlıkta görünen ad */
    title?: string
    /** Geri butonu gösterilir; doğrudan açıldıysa bu route'a dönülür */
    back?: string
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // Geri gelince eski konuma, yeni sayfada en üste.
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    {
      path: '/giris',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, title: 'Giriş' },
    },
    {
      path: '/',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: { title: 'Özet' },
    },
    {
      path: '/borclar',
      name: 'debts',
      component: () => import('@/views/DebtsView.vue'),
      meta: { title: 'Borçlar' },
    },
    {
      path: '/borclar/yeni',
      name: 'debt-new',
      component: () => import('@/views/DebtFormView.vue'),
      meta: { title: 'Yeni borç', back: 'debts' },
    },
    {
      path: '/borclar/:id',
      name: 'debt',
      component: () => import('@/views/DebtDetailView.vue'),
      props: true,
      meta: { title: 'Borç', back: 'debts' },
    },
    {
      path: '/borclar/:id/duzenle',
      name: 'debt-edit',
      component: () => import('@/views/DebtFormView.vue'),
      props: true,
      meta: { title: 'Borcu düzenle', back: 'debts' },
    },
    {
      path: '/gelir-gider',
      name: 'cashflow',
      component: () => import('@/views/CashflowView.vue'),
      meta: { title: 'Gelir-Gider' },
    },
    {
      path: '/gelir-gider/yeni',
      name: 'cashflow-new',
      component: () => import('@/views/CashflowItemFormView.vue'),
      meta: { title: 'Yeni kayıt', back: 'cashflow' },
    },
    {
      path: '/gelir-gider/kayitlar',
      name: 'cashflow-items',
      component: () => import('@/views/CashflowItemsView.vue'),
      meta: { title: 'Tüm kayıtlar', back: 'cashflow' },
    },
    {
      path: '/gelir-gider/kayit/:id',
      name: 'cashflow-edit',
      component: () => import('@/views/CashflowItemFormView.vue'),
      props: true,
      meta: { title: 'Kaydı düzenle', back: 'cashflow-items' },
    },
    {
      path: '/gelir-gider/kategoriler',
      name: 'categories',
      component: () => import('@/views/CategoriesView.vue'),
      meta: { title: 'Kategoriler', back: 'cashflow' },
    },
    {
      path: '/ara',
      name: 'search',
      component: () => import('@/views/SearchView.vue'),
      meta: { title: 'Ara', back: 'dashboard' },
    },
    {
      path: '/ayarlar',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { title: 'Ayarlar' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.ready()
  if (!to.meta.public && !auth.isAuthenticated) {
    return { name: 'login', query: to.fullPath !== '/' ? { r: to.fullPath } : undefined }
  }
  if (to.name === 'login' && auth.isAuthenticated) return { name: 'dashboard' }
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Duely` : 'Duely'
})

export default router

import { type NavigationGuardReturn, createRouter, createWebHashHistory } from 'vue-router';

import { isUserLogined, isUserUnlocked } from '@/lib/userstate.ts';

import LoginPage from '@/views/desktop/LoginPage.vue';
import SignUpPage from '@/views/desktop/SignupPage.vue';
import VerifyEmailPage from '@/views/desktop/VerifyEmailPage.vue';
import ForgetPasswordPage from '@/views/desktop/ForgetPasswordPage.vue';
import ResetPasswordPage from '@/views/desktop/ResetPasswordPage.vue';
import OAuth2CallbackPage from '@/views/desktop/OAuth2CallbackPage.vue';
import UnlockPage from '@/views/desktop/UnlockPage.vue';

import AIStageHome from '@/views/desktop/ai/AIStageHome.vue';

import TransactionListPage from '@/views/desktop/transactions/ListPage.vue';
import StatisticsTransactionPage from '@/views/desktop/statistics/TransactionPage.vue';
import InsightsExplorerPage from '@/views/desktop/insights/ExplorerPage.vue';
import AccountListPage from '@/views/desktop/accounts/ListPage.vue';

import SettingsPageLayout from '@/views/desktop/settings/SettingsPageLayout.vue';
import TransactionCategoryListPage from '@/views/desktop/categories/ListPage.vue';
import TransactionTagListPage from '@/views/desktop/tags/ListPage.vue';
import TransactionTemplateListPage from '@/views/desktop/templates/ListPage.vue';
import ScheduledTransactionListPage from '@/views/desktop/schedules/ListPage.vue';
import ExchangeRatesListPage from '@/views/desktop/exchangerates/ListPage.vue';

function checkLogin(): NavigationGuardReturn {
    if (!isUserLogined()) {
        return { path: '/login', replace: true };
    }

    if (!isUserUnlocked()) {
        return { path: '/unlock', replace: true };
    }

    return true;
}

function checkLocked(): NavigationGuardReturn {
    if (!isUserLogined()) {
        return { path: '/login', replace: true };
    }

    if (isUserUnlocked()) {
        return { path: '/', replace: true };
    }

    return true;
}

function checkNotLogin(): NavigationGuardReturn {
    if (isUserLogined() && !isUserUnlocked()) {
        return { path: '/unlock', replace: true };
    }

    if (isUserLogined()) {
        return { path: '/', replace: true };
    }

    return true;
}

const router = createRouter({
    history: createWebHashHistory(),
    routes: [
        {
            name: 'OverviewHome',
            path: '/',
            component: AIStageHome,
            beforeEnter: checkLogin
        },
        {
            name: 'TransactionList',
            path: '/transaction/list',
            component: TransactionListPage,
            beforeEnter: checkLogin,
            props: route => ({
                initPageType: route.query['pageType'],
                initDateType: route.query['dateType'],
                initMaxTime: route.query['maxTime'],
                initMinTime: route.query['minTime'],
                initType: route.query['type'],
                initCategoryIds: route.query['categoryIds'],
                initAccountIds: route.query['accountIds'],
                initTagFilter: route.query['tagFilter'],
                initAmountFilter: route.query['amountFilter'],
                initKeyword: route.query['keyword'],
                initMatchMode: route.query['matchMode']
            })
        },
        {
            name: 'StatisticsTransaction',
            path: '/statistics/transaction',
            component: StatisticsTransactionPage,
            beforeEnter: checkLogin,
            props: route => ({
                initAnalysisType: route.query['analysisType'],
                initChartDataType: route.query['chartDataType'],
                initChartType: route.query['chartType'],
                initChartDateType: route.query['chartDateType'],
                initStartTime: route.query['startTime'],
                initEndTime: route.query['endTime'],
                initFilterAccountIds: route.query['filterAccountIds'],
                initFilterCategoryIds: route.query['filterCategoryIds'],
                initTagFilter: route.query['tagFilter'],
                initKeyword: route.query['keyword'],
                initMatchMode: route.query['matchMode'],
                initSortingType: route.query['sortingType'],
                initTrendDateAggregationType: route.query['trendDateAggregationType'],
                initAssetTrendsDateAggregationType: route.query['assetTrendsDateAggregationType']
            })
        },
        {
            name: 'InsightsExplorer',
            path: '/insights/explorer',
            component: InsightsExplorerPage,
            beforeEnter: checkLogin,
            props: route => ({
                initId: route.query['id'],
                initActiveTab: route.query['activeTab'],
                initDateRangeType: route.query['dateRangeType'],
                initStartTime: route.query['startTime'],
                initEndTime: route.query['endTime']
            })
        },
        {
            name: 'AccountList',
            path: '/account/list',
            component: AccountListPage,
            beforeEnter: checkLogin
        },
        {
            path: '/',
            component: SettingsPageLayout,
            beforeEnter: checkLogin,
            children: [
                {
                    name: 'CategoryList',
                    path: '/category/list',
                    component: TransactionCategoryListPage,
                    beforeEnter: checkLogin
                },
                {
                    name: 'TagList',
                    path: '/tag/list',
                    component: TransactionTagListPage,
                    beforeEnter: checkLogin
                },
                {
                    name: 'TemplateList',
                    path: '/template/list',
                    component: TransactionTemplateListPage,
                    beforeEnter: checkLogin
                },
                {
                    name: 'ScheduleList',
                    path: '/schedule/list',
                    component: ScheduledTransactionListPage,
                    beforeEnter: checkLogin
                },
                {
                    name: 'ExchangeRates',
                    path: '/exchange_rate',
                    component: ExchangeRatesListPage,
                    beforeEnter: checkLogin
                }
            ]
        },
        {
            path: '/login',
            component: LoginPage,
            beforeEnter: checkNotLogin
        },
        {
            path: '/signup',
            component: SignUpPage,
            beforeEnter: checkNotLogin
        },
        {
            path: '/verify_email',
            component: VerifyEmailPage,
            props: route => ({
                email: route.query['email'],
                token: route.query['token'],
                hasValidEmailVerifyToken: route.query['emailSent'] === 'true'
            })
        },
        {
            path: '/forgetpassword',
            component: ForgetPasswordPage,
            beforeEnter: checkNotLogin
        },
        {
            path: '/resetpassword',
            component: ResetPasswordPage,
            props: route => ({
                token: route.query['token']
            })
        },
        {
            path: '/oauth2_callback',
            component: OAuth2CallbackPage,
            props: route => ({
                token: route.query['token'],
                provider: route.query['provider'],
                platform: route.query['platform'],
                userName: route.query['userName'],
                errorCode: route.query['errorCode'],
                errorMessage: route.query['errorMessage']
            })
        },
        {
            path: '/unlock',
            component: UnlockPage,
            beforeEnter: checkLocked
        },
        {
            path: '/:pathMatch(.*)*',
            redirect: '/'
        }
    ]
});

export default router;

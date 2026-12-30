import crypto from 'node:crypto';

const TOKEN = process.argv[2];
const BASE_URL = process.argv[3] || 'http://127.0.0.1:8088/api';

if (!TOKEN) {
    console.error('Usage: node seed-demo-data.mjs <apiToken> [apiBaseUrl]');
    process.exit(1);
}

async function api(method, path, body) {
    const res = await fetch(`${BASE_URL}${path}`, {
        method,
        headers: {
            'Authorization': `Bearer ${TOKEN}`,
            'Content-Type': 'application/json',
            'X-Timezone-Offset': '-480'
        },
        body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(`${method} ${path} failed (${res.status}): ${JSON.stringify(json)}`);
    }
    return json.result;
}

function unixDaysAgo(daysAgo, hour = 12, minute = 0) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return Math.floor(d.getTime() / 1000);
}

async function main() {
    const existingAccounts = await api('GET', '/v1/accounts/list.json');
    let categoriesByType = await api('GET', '/v1/transaction/categories/list.json');

    const defaultCategoryDefs = [
        // type 1 = Income
        {
            type: 1, name: '职业收入', icon: '1', color: '22c55e',
            subs: [
                { name: '工资薪金', icon: '1', color: '22c55e' },
                { name: '奖金报销', icon: '1', color: '10b981' }
            ]
        },
        {
            type: 1, name: '金融投资', icon: '1', color: '06b6d4',
            subs: [
                { name: '理财收益', icon: '1', color: '06b6d4' }
            ]
        },
        // type 2 = Expense
        {
            type: 2, name: '食品饮料', icon: '1', color: 'f97316',
            subs: [
                { name: '餐饮三餐', icon: '1', color: 'f97316' },
                { name: '咖啡饮品', icon: '1', color: 'fb923c' }
            ]
        },
        {
            type: 2, name: '交通出行', icon: '1', color: '3b82f6',
            subs: [
                { name: '打车地铁', icon: '1', color: '3b82f6' }
            ]
        },
        {
            type: 2, name: '服饰外貌', icon: '1', color: 'ec4899',
            subs: [
                { name: '购物服饰', icon: '1', color: 'ec4899' }
            ]
        },
        {
            type: 2, name: '住宅家居', icon: '1', color: '8b5cf6',
            subs: [
                { name: '房租水电', icon: '1', color: '8b5cf6' }
            ]
        },
        {
            type: 2, name: '休闲娱乐', icon: '1', color: 'eab308',
            subs: [
                { name: '健身娱乐', icon: '1', color: 'eab308' }
            ]
        },
        {
            type: 2, name: '交流通讯', icon: '1', color: '6366f1',
            subs: [
                { name: '订阅通讯', icon: '1', color: '6366f1' }
            ]
        },
        // type 3 = Transfer
        {
            type: 3, name: '一般转账', icon: '1', color: '64748b',
            subs: [
                { name: '账户转账', icon: '1', color: '64748b' },
                { name: '信用卡还款', icon: '1', color: '475569' }
            ]
        }
    ];

    const hasAnyCategories = ['1', '2', '3'].every(t => (categoriesByType[t] || []).length > 0);
    if (!hasAnyCategories) {
        for (const def of defaultCategoryDefs) {
            if ((categoriesByType[String(def.type)] || []).some(p => p.name === def.name)) continue;
            const primary = await api('POST', '/v1/transaction/categories/add.json', {
                name: def.name,
                type: def.type,
                parentId: '0',
                icon: def.icon,
                iconType: 0,
                color: def.color,
                comment: '',
                clientSessionId: crypto.randomUUID()
            });
            for (const sub of def.subs) {
                await api('POST', '/v1/transaction/categories/add.json', {
                    name: sub.name,
                    type: def.type,
                    parentId: primary.id,
                    icon: sub.icon,
                    iconType: 0,
                    color: sub.color,
                    comment: '',
                    clientSessionId: crypto.randomUUID()
                });
            }
        }
        categoriesByType = await api('GET', '/v1/transaction/categories/list.json');
    }

    const accountMap = {};
    for (const acc of existingAccounts) {
        accountMap[acc.name] = acc.id;
    }

    const accountsToCreate = [
        { name: '微信零钱', category: 4, icon: '500', color: '07c160', balance: '285000', comment: '日常扫码支付' },
        { name: '支付宝', category: 4, icon: '500', color: '1677ff', balance: '420000', comment: '网购与生活缴费' },
        { name: '招商银行储蓄卡', category: 2, icon: '100', color: 'e63946', balance: '3860000', comment: '工资卡与储蓄' },
        { name: '招商银行信用卡', category: 3, icon: '100', color: 'f59e0b', balance: '-185000', comment: '每月10日账单日', creditCardStatementDate: 10 },
        { name: '现金钱包', category: 1, icon: '1', color: '8b5cf6', balance: '68000', comment: '备用现金' }
    ];

    const balanceTime = unixDaysAgo(90, 0, 0);
    for (const acc of accountsToCreate) {
        if (accountMap[acc.name]) continue;
        const created = await api('POST', '/v1/accounts/add.json', {
            name: acc.name,
            category: acc.category,
            type: 1,
            icon: acc.icon,
            iconType: 0,
            color: acc.color,
            currency: 'CNY',
            balance: acc.balance,
            balanceTime,
            comment: acc.comment,
            creditCardStatementDate: acc.creditCardStatementDate,
            clientSessionId: crypto.randomUUID()
        });
        accountMap[created.name] = created.id;
    }

    function pickSubCategory(catType, keywords) {
        const primaries = categoriesByType[String(catType)] || [];
        const subs = [];
        for (const p of primaries) {
            for (const s of (p.subCategories || [])) {
                subs.push({ id: s.id, name: s.name, parentName: p.name });
            }
        }
        for (const kw of keywords) {
            const found = subs.find(s => s.name.toLowerCase().includes(kw.toLowerCase()) || s.parentName.toLowerCase().includes(kw.toLowerCase()));
            if (found) return found.id;
        }
        return subs[0]?.id || '0';
    }

    const catSalary = pickSubCategory(1, ['salary', '工资', '薪资', 'income']);
    const catBonus = pickSubCategory(1, ['bonus', '奖金', 'reimburse', '报销', 'other']);
    const catInvest = pickSubCategory(1, ['invest', '理财', '利息', 'interest']);

    const catFood = pickSubCategory(2, ['food', 'meal', 'dining', '餐饮', '三餐', '食品', '午餐']);
    const catDrink = pickSubCategory(2, ['drink', 'coffee', '茶', '咖啡', '饮料', '零食']);
    const catTransport = pickSubCategory(2, ['transport', 'taxi', 'subway', '交通', '打车', '地铁']);
    const catShopping = pickSubCategory(2, ['shop', 'cloth', '购物', '服饰', '日用']);
    const catHousing = pickSubCategory(2, ['rent', 'hous', '房租', '水电', '物业', '居家']);
    const catEnt = pickSubCategory(2, ['entertain', 'movie', 'game', '娱乐', '休闲', '健身']);
    const catSub = pickSubCategory(2, ['telecom', 'internet', '通讯', '网费', '订阅']);

    const catTransfer = pickSubCategory(3, ['transfer', '转账', '一般', 'general']);
    const catRepay = pickSubCategory(3, ['repay', 'credit', '还款', '信用卡']);

    const existingTags = await api('GET', '/v1/transaction/tags/list.json');
    const tagMap = {};
    for (const t of existingTags) tagMap[t.name] = t.id;

    for (const name of ['日常', '出差报销', '双十一', '周末聚餐', '订阅服务']) {
        if (tagMap[name]) continue;
        const created = await api('POST', '/v1/transaction/tags/add.json', { groupId: '0', name });
        tagMap[created.name] = created.id;
    }

    const txs = [
        // ~2 months ago
        { type: 2, cat: catSalary, src: '招商银行储蓄卡', amt: 18500, d: 65, h: 10, comment: '月度工资发放', tags: [] },
        { type: 3, cat: catHousing, src: '招商银行储蓄卡', amt: 3500, d: 63, h: 9, comment: '月度房租', tags: ['日常'] },
        { type: 3, cat: catFood, src: '微信零钱', amt: 38.5, d: 60, h: 12, comment: '工作日午餐', tags: ['日常'] },
        { type: 3, cat: catFood, src: '招商银行信用卡', amt: 326, d: 55, h: 19, comment: '和朋友吃火锅', tags: ['周末聚餐'] },
        { type: 3, cat: catShopping, src: '支付宝', amt: 459, d: 50, h: 20, comment: '运动鞋', tags: [] },
        { type: 4, cat: catTransfer, src: '招商银行储蓄卡', dst: '微信零钱', amt: 2000, d: 46, h: 9, comment: '补充微信零钱', tags: [] },
        { type: 2, cat: catInvest, src: '支付宝', amt: 245.8, d: 42, h: 14, comment: '理财分红', tags: [] },

        // ~1 month ago
        { type: 2, cat: catSalary, src: '招商银行储蓄卡', amt: 18500, d: 35, h: 10, comment: '月度工资发放', tags: [] },
        { type: 3, cat: catHousing, src: '招商银行储蓄卡', amt: 3500, d: 34, h: 10, comment: '月度房租', tags: ['日常'] },
        { type: 3, cat: catHousing, src: '支付宝', amt: 215.4, d: 30, h: 18, comment: '水电燃气缴费', tags: ['日常'] },
        { type: 3, cat: catShopping, src: '招商银行信用卡', amt: 1299, d: 26, h: 21, comment: '降噪耳机', tags: ['双十一'] },
        { type: 3, cat: catTransport, src: '支付宝', amt: 420, d: 22, h: 8, comment: '出差高铁票', tags: ['出差报销'] },
        { type: 2, cat: catBonus, src: '招商银行储蓄卡', amt: 676, d: 18, h: 16, comment: '差旅报销到账', tags: ['出差报销'] },
        { type: 3, cat: catEnt, src: '招商银行信用卡', amt: 299, d: 16, h: 20, comment: '健身房月卡续费', tags: ['订阅服务'] },
        { type: 4, cat: catRepay, src: '招商银行储蓄卡', dst: '招商银行信用卡', amt: 2000, d: 14, h: 11, comment: '还信用卡账单', tags: [] },

        // Recent 12 days
        { type: 3, cat: catHousing, src: '招商银行储蓄卡', amt: 3500, d: 10, h: 9, comment: '本月房租', tags: ['日常'] },
        { type: 3, cat: catFood, src: '微信零钱', amt: 36, d: 9, h: 12, comment: '轻食沙拉午餐', tags: ['日常'] },
        { type: 3, cat: catDrink, src: '微信零钱', amt: 28, d: 8, h: 15, comment: '下午茶拿铁咖啡', tags: ['日常'] },
        { type: 2, cat: catSalary, src: '招商银行储蓄卡', amt: 18500, d: 6, h: 10, comment: '本月工资发放', tags: [] },
        { type: 3, cat: catFood, src: '招商银行信用卡', amt: 468, d: 5, h: 19, comment: '周末烤肉聚餐', tags: ['周末聚餐'] },
        { type: 3, cat: catShopping, src: '支付宝', amt: 899, d: 4, h: 21, comment: '冬季外套', tags: [] },
        { type: 3, cat: catSub, src: '招商银行信用卡', amt: 145, d: 3, h: 10, comment: 'AI 工具与云服务订阅', tags: ['订阅服务'] },
        { type: 3, cat: catFood, src: '微信零钱', amt: 128.5, d: 2, h: 18, comment: '超市采购水果牛奶', tags: ['日常'] },
        { type: 3, cat: catTransport, src: '微信零钱', amt: 45, d: 1, h: 22, comment: '晚归打车', tags: ['日常'] },
        { type: 3, cat: catFood, src: '微信零钱', amt: 32, d: 0, h: 12, comment: '今日午饭', tags: ['日常'] },
        { type: 2, cat: catInvest, src: '支付宝', amt: 312.5, d: 0, h: 14, comment: '理财收益到账', tags: [] }
    ];

    for (const tx of txs) {
        const cents = Math.round(tx.amt * 100);
        await api('POST', '/v1/transactions/add.json', {
            type: tx.type,
            categoryId: tx.cat,
            time: unixDaysAgo(tx.d, tx.h, 15),
            utcOffset: 480,
            sourceAccountId: accountMap[tx.src],
            destinationAccountId: tx.dst ? accountMap[tx.dst] : '0',
            sourceAmount: cents,
            destinationAmount: tx.type === 4 ? cents : 0,
            hideAmount: false,
            tagIds: (tx.tags || []).map(n => tagMap[n]).filter(Boolean),
            pictureIds: [],
            comment: tx.comment,
            clientSessionId: crypto.randomUUID()
        });
    }

    await api('POST', '/v1/transaction/templates/add.json', {
        templateType: 1,
        name: '每日咖啡',
        type: 3,
        categoryId: catDrink,
        sourceAccountId: accountMap['微信零钱'],
        destinationAccountId: '0',
        sourceAmount: 2800,
        destinationAmount: 0,
        hideAmount: false,
        tagIds: [tagMap['日常']].filter(Boolean),
        comment: '日常提神咖啡',
        clientSessionId: crypto.randomUUID()
    });

    await api('POST', '/v1/transaction/templates/add.json', {
        templateType: 2,
        name: '每月房租',
        type: 3,
        categoryId: catHousing,
        sourceAccountId: accountMap['招商银行储蓄卡'],
        destinationAccountId: '0',
        sourceAmount: 350000,
        destinationAmount: 0,
        hideAmount: false,
        tagIds: [tagMap['日常']].filter(Boolean),
        comment: '每月1号自动记房租',
        scheduledFrequencyType: 2,
        scheduledFrequency: '1',
        timeZone: 'Asia/Shanghai',
        utcOffset: 480,
        clientSessionId: crypto.randomUUID()
    });

    console.log(`Seeded ${accountsToCreate.length} accounts, ${txs.length} transactions, 1 template, 1 schedule.`);
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});

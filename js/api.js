/**
 * 数据层 - 云函数调用、状态管理
 */

/**
 * 初始化云开发SDK
 */
async function initCloudBase() {
    try {
        const { ENV_ID } = window.AppConfig;
        const StateManager = window.StateManager;
        const Utils = window.Utils;
        
        // 支持新旧两种 SDK
        const sdk = typeof cloudbase !== 'undefined' ? cloudbase : tcb;
        
        if (typeof sdk === 'undefined') {
            throw new Error('云开发SDK未加载');
        }

        const appInstance = sdk.init({
            env: ENV_ID
        });

        // 新版本 SDK 匿名登录
        const auth = appInstance.auth();
        await auth.signInAnonymously();
        console.log('匿名登录成功');

        const dbInstance = appInstance.database();
        console.log('云开发初始化成功');
        
        // 保存实例到状态管理
        StateManager.setApp(appInstance);
        StateManager.setDb(dbInstance);
        
        return true;
    } catch (error) {
        console.error('云开发初始化失败:', error);
        window.Utils.showError('云开发初始化失败，请检查配置');
        return false;
    }
}

/**
 * 查询入库记录
 */
async function fetchInboundRecords(cursor = null, filters = {}) {
    const StateManager = window.StateManager;
    const { PAGE_SIZE } = window.AppConfig;
    const app = StateManager.getApp();

    try {
        // 构建请求参数
        const requestData = {
            type: 'inbound',
            limit: PAGE_SIZE,
            cursor: cursor
        };

        // 添加过滤条件
        if (filters.customerName) requestData.customerName = filters.customerName;
        if (filters.channelType) requestData.channelType = filters.channelType;
        if (filters.shopName) requestData.shopName = filters.shopName;
        if (filters.trackingNumber) requestData.trackingNumber = filters.trackingNumber;
        if (filters.model) requestData.model = filters.model;
        if (filters.hasIssue !== undefined) {
            requestData.hasIssue = filters.hasIssue;
            console.log('⚠️ hasIssue过滤参数已添加:', requestData.hasIssue, '(类型:', typeof requestData.hasIssue, ')');
        }
        if (filters.startDate) requestData.startDate = filters.startDate;
        if (filters.endDate) requestData.endDate = filters.endDate;

        console.log('传递给云函数的完整请求参数:', JSON.stringify(requestData, null, 2));

        // 调用云函数查询入库记录
        const result = await app.callFunction({
            name: 'queryRecords',
            data: { data: requestData }
        });

        const records = result.result.data || [];
        const nextCursor = result.result.cursor;
        const hasMore = result.result.hasMore !== undefined ? result.result.hasMore : !!nextCursor;

        // 更新分页状态
        if (!cursor && cursor !== 0) {
            StateManager.setInboundRecords(records, false);
            StateManager.setInboundPage(1);
        } else {
            StateManager.setInboundRecords(records, true);
        }

        StateManager.setInboundCursor(nextCursor);
        StateManager.setInboundHasMore(hasMore);
        StateManager.setInboundFilters(filters);
        
        const state = StateManager.getInboundState();
        const currentPage = Math.ceil(state.totalRecords / PAGE_SIZE);
        StateManager.setInboundPage(currentPage);

        console.log('入库查询结果:', {
            记录数: records.length,
            当前页: currentPage,
            总记录数: state.totalRecords,
            还有更多: hasMore,
            下一页游标: nextCursor,
            过滤条件: filters
        });

        return { records: state.currentRecords, nextCursor, hasMore, currentPage };
    } catch (error) {
        console.error('查询入库记录失败:', error);
        return null;
    }
}

/**
 * 查询出库记录
 */
async function fetchOutboundRecords(cursor = null, filters = {}) {
    const StateManager = window.StateManager;
    const { PAGE_SIZE } = window.AppConfig;
    const app = StateManager.getApp();

    try {
        // 构建请求参数
        const requestData = {
            type: 'outbound',
            limit: PAGE_SIZE,
            cursor: cursor
        };

        // 添加过滤条件
        if (filters.customerName) requestData.customerName = filters.customerName;
        if (filters.model) requestData.model = filters.model;
        if (filters.startDate) requestData.startDate = filters.startDate;
        if (filters.endDate) requestData.endDate = filters.endDate;

        // 调用云函数查询出库记录
        const result = await app.callFunction({
            name: 'queryRecords',
            data: { data: requestData }
        });

        const records = result.result.data || [];
        const nextCursor = result.result.cursor;
        const hasMore = result.result.hasMore !== undefined ? result.result.hasMore : !!nextCursor;

        // 更新分页状态
        if (!cursor && cursor !== 0) {
            StateManager.setOutboundRecords(records, false);
            StateManager.setOutboundPage(1);
        } else {
            StateManager.setOutboundRecords(records, true);
        }

        StateManager.setOutboundCursor(nextCursor);
        StateManager.setOutboundHasMore(hasMore);
        StateManager.setOutboundFilters(filters);
        
        const state = StateManager.getOutboundState();
        const currentPage = Math.ceil(state.totalRecords / PAGE_SIZE);
        StateManager.setOutboundPage(currentPage);

        return { records: state.currentRecords, nextCursor, hasMore, currentPage };
    } catch (error) {
        console.error('查询出库记录失败:', error);
        return null;
    }
}

/**
 * 删除记录
 */
async function deleteRecord(recordId, type) {
    const app = window.StateManager.getApp();
    const isInbound = type === 'inbound';
    const functionName = isInbound ? 'deleteInboundRecord' : 'deleteOutboundRecord';

    try {
        const result = await app.callFunction({
            name: functionName,
            data: { data: { _id: recordId } }
        });

        console.log('删除结果:', result);
        return result.result && result.result.success;
    } catch (error) {
        console.error('删除记录失败:', error);
        throw error;
    }
}

/**
 * 更新记录
 */
async function updateRecord(recordId, type, updateData) {
    const app = window.StateManager.getApp();

    const requestData = {
        data: {
            recordId: recordId,
            type: type,
            updateData: updateData
        }
    };

    console.log('传递给云函数的数据:', JSON.stringify(requestData, null, 2));

    try {
        const result = await app.callFunction({
            name: 'updateRecord',
            data: requestData
        });

        console.log('更新结果:', result);
        return result.result && result.result.success;
    } catch (error) {
        console.error('更新记录失败:', error);
        throw error;
    }
}

/**
 * 加载手机型号列表
 * @param {string} brand - 可选，品牌名称（获取指定品牌的型号）
 */
async function loadPhoneModels(brand) {
    const app = window.StateManager.getApp();

    try {
        const requestData = brand 
            ? { action: 'getModelsByBrand', brand: brand }
            : { action: 'getAllModels' };

        const result = await app.callFunction({
            name: 'phoneModels',
            data: requestData
        });

        if (result.result && result.result.success) {
            const models = result.result.data || [];
            if (!brand) {
                window.StateManager.setPhoneModels(models);
            }
            return models;
        }
        return [];
    } catch (error) {
        console.error('加载手机型号失败:', error);
        throw error;
    }
}

/**
 * 加载手机品牌列表（带型号）
 */
async function loadPhoneBrands() {
    const app = window.StateManager.getApp();

    try {
        const result = await app.callFunction({
            name: 'phoneModels',
            data: { action: 'getBrands' }
        });

        if (result.result && result.result.success) {
            const brands = result.result.data || [];
            return brands;
        }
        return [];
    } catch (error) {
        console.error('加载手机品牌失败:', error);
        throw error;
    }
}

/**
 * 添加手机品牌
 * @param {string} brand - 品牌名称
 * @returns {Object} { success, errMsg }
 */
async function addPhoneBrand(brand) {
    const app = window.StateManager.getApp();

    try {
        const result = await app.callFunction({
            name: 'phoneModels',
            data: {
                action: 'addBrand',
                brand: brand
            }
        });

        console.log('添加品牌结果:', result);
        return {
            success: result.result?.success || false,
            errMsg: result.result?.errMsg || '添加失败'
        };
    } catch (error) {
        console.error('添加品牌失败:', error);
        throw error;
    }
}

/**
 * 为品牌添加型号
 * @param {string} brand - 品牌名称
 * @param {string[]} models - 型号数组
 * @returns {Object} { success, errMsg, addedCount }
 */
async function addPhoneModels(brand, models) {
    const app = window.StateManager.getApp();

    try {
        const result = await app.callFunction({
            name: 'phoneModels',
            data: {
                action: 'addModels',
                brand: brand,
                models: models
            }
        });

        return {
            success: result.result?.success || false,
            errMsg: result.result?.errMsg || '添加失败',
            addedCount: result.result?.addedCount || 0
        };
    } catch (error) {
        console.error('添加型号失败:', error);
        throw error;
    }
}

/**
 * 根据类型加载渠道
 */
async function loadShopsByType(type) {
    const app = window.StateManager.getApp();

    try {
        const result = await app.callFunction({
            name: 'getShops',
            data: {
                action: 'getShopsByType',
                type: type
            }
        });

        if (result.result && result.result.success) {
            return result.result.data || [];
        }
        return [];
    } catch (error) {
        console.error('加载渠道列表失败:', error);
        throw error;
    }
}

/**
 * 通过云函数获取真实图片URL
 */
async function getRealImageUrl(fileID) {
    if (!fileID) return '';
    
    const app = window.StateManager.getApp();

    try {
        const result = await app.callFunction({
            name: 'getRealImageUrl',
            data: { fileID: fileID }
        });

        if (result.result && result.result.realUrl) {
            return result.result.realUrl;
        }
    } catch (error) {
        console.error('获取真实图片地址失败:', error);
    }

    return fileID;
}

/**
 * 获取最近N天的统计数据
 * @param {number} days - 天数
 * @returns {Object} 统计数据
 */
async function fetchStatsData(days = 7) {
    const app = window.StateManager.getApp();
    const Utils = window.Utils;

    try {
        // 计算日期范围
        const endDate = new Date();
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days + 1);

        const startDateStr = Utils.formatDate(startDate, false);
        const endDateStr = Utils.formatDate(endDate, false);

        console.log(`获取统计数据: ${startDateStr} 到 ${endDateStr}`);

        // 分页查询所有入库记录
        const inboundRecords = [];
        let cursor = null;
        let hasMore = true;

        while (hasMore) {
            const result = await app.callFunction({
                name: 'queryRecords',
                data: {
                    data: {
                        type: 'inbound',
                        startDate: startDateStr,
                        endDate: endDateStr,
                        limit: 100,  // 云函数最大限制100
                        cursor: cursor
                    }
                }
            });

            if (result.result && result.result.success) {
                const data = result.result.data || [];
                inboundRecords.push(...data);
                hasMore = result.result.hasMore;
                cursor = result.result.cursor;

                console.log(`已获取 ${inboundRecords.length} 条入库记录`);

                // 防止无限循环（最多查询100次，即最多10000条记录）
                if (inboundRecords.length >= 10000) {
                    console.warn('达到最大查询限制，停止查询入库记录');
                    break;
                }
            } else {
                hasMore = false;
            }
        }

        // 分页查询所有出库记录
        const outboundRecords = [];
        cursor = null;
        hasMore = true;

        while (hasMore) {
            const result = await app.callFunction({
                name: 'queryRecords',
                data: {
                    data: {
                        type: 'outbound',
                        startDate: startDateStr,
                        endDate: endDateStr,
                        limit: 100,
                        cursor: cursor
                    }
                }
            });

            if (result.result && result.result.success) {
                const data = result.result.data || [];
                outboundRecords.push(...data);
                hasMore = result.result.hasMore;
                cursor = result.result.cursor;

                console.log(`已获取 ${outboundRecords.length} 条出库记录`);

                // 防止无限循环
                if (outboundRecords.length >= 10000) {
                    console.warn('达到最大查询限制，停止查询出库记录');
                    break;
                }
            } else {
                hasMore = false;
            }
        }

        console.log(`总计获取到 ${inboundRecords.length} 条入库记录, ${outboundRecords.length} 条出库记录`);

        // 生成最近N天的日期列表
        const dateList = [];
        for (let i = days - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            // 使用 extractDateString 确保格式一致
            const dateStr = Utils.extractDateString(date);
            if (dateStr) {
                dateList.push(dateStr);
            }
        }

        console.log('统计日期范围:', dateList[0], '至', dateList[dateList.length - 1]);

        // 按日期分组统计
        const stats = {
            dates: dateList,
            inboundCounts: [],    // 入库记录数
            inboundPhones: [],    // 入库手机数量
            outboundCounts: [],    // 出库记录数
            outboundPhones: []     // 出库手机数量
        };

        // 统计每天的数据
        dateList.forEach(date => {
            // 入库记录数
            const dayInbound = inboundRecords.filter(r => {
                const rawDate = r.inboundDate || r.createTime?.$date;
                const recordDate = Utils.extractDateString(rawDate);
                return recordDate === date;
            });
            stats.inboundCounts.push(dayInbound.length);

            // 入库手机数量
            const phoneCount = dayInbound.reduce((sum, r) => {
                return sum + (r.phoneModels ? r.phoneModels.reduce((s, p) => s + (p.quantity || 0), 0) : 0);
            }, 0);
            stats.inboundPhones.push(phoneCount);

            // 出库记录数
            const dayOutbound = outboundRecords.filter(r => {
                const rawDate = r.outboundDate || r.createTime?.$date;
                const recordDate = Utils.extractDateString(rawDate);
                return recordDate === date;
            });
            stats.outboundCounts.push(dayOutbound.length);

            // 出库手机数量
            const outboundPhoneCount = dayOutbound.reduce((sum, r) => {
                return sum + (r.phoneModels ? r.phoneModels.reduce((s, p) => s + (p.quantity || 0), 0) : 0);
            }, 0);
            stats.outboundPhones.push(outboundPhoneCount);
        });

        // 总计
        stats.totalInbound = inboundRecords.length;
        stats.totalOutbound = outboundRecords.length;
        stats.totalPhones = stats.inboundPhones.reduce((a, b) => a + b, 0);
        stats.totalOutboundPhones = stats.outboundPhones.reduce((a, b) => a + b, 0);

        console.log('统计完成:', {
            '入库记录': stats.totalInbound,
            '入库手机': stats.totalPhones,
            '出库记录': stats.totalOutbound,
            '出库手机': stats.totalOutboundPhones
        });

        return stats;
    } catch (error) {
        console.error('获取统计数据失败:', error);
        return null;
    }
}

/**
 * 按手机型号统计指定日期的出入库数量
 * @param {string} date - 日期字符串 (YYYY-MM-DD)
 * @returns {Object|null} 按型号统计的结果
 */
async function getPhoneModelStats(date) {
    if (!date) {
        console.error('getPhoneModelStats: date 参数必填');
        return null;
    }

    const app = window.StateManager.getApp();
    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);
    const endDateStr = Utils.formatDate(nextDate, false);

    try {
        console.log(`按型号统计: ${date}`);

        // 查询指定日期的入库记录
        const inboundResult = await app.callFunction({
            name: 'queryRecords',
            data: {
                data: {
                    type: 'inbound',
                    startDate: date,
                    endDate: endDateStr,
                    limit: 1000
                }
            }
        });

        // 查询指定日期的出库记录
        const outboundResult = await app.callFunction({
            name: 'queryRecords',
            data: {
                data: {
                    type: 'outbound',
                    startDate: date,
                    endDate: endDateStr,
                    limit: 1000
                }
            }
        });

        const inboundRecords = inboundResult.result?.data || [];
        const outboundRecords = outboundResult.result?.data || [];

        console.log(`按型号统计 - 日期范围: ${date} ~ ${endDateStr}`);
        console.log(`获取到 ${inboundRecords.length} 条入库记录, ${outboundRecords.length} 条出库记录`);
        
        // 调试：打印第一条入库记录的手机型号数据
        if (inboundRecords.length > 0) {
            console.log('第一条入库记录:', JSON.stringify(inboundRecords[0], null, 2));
        }

        // 按型号分组统计
        const modelStats = {};

        // 统计入库（独立订单数 = 入库记录条数，不因同一订单含多种型号而重复计算）
        const totalInboundOrders = inboundRecords.length;
        inboundRecords.forEach(record => {
            const countedModels = new Set();
            if (record.phoneModels) {
                record.phoneModels.forEach(phone => {
                    const modelName = phone.model || phone.name || '未知型号';
                    if (!modelStats[modelName]) {
                        modelStats[modelName] = { inbound: 0, outbound: 0, inboundOrders: 0, outboundOrders: 0 };
                    }
                    modelStats[modelName].inbound += phone.quantity || 0;
                    if (!countedModels.has(modelName)) {
                        modelStats[modelName].inboundOrders += 1;
                        countedModels.add(modelName);
                    }
                });
            }
        });

        // 统计出库（独立订单数 = 出库记录条数）
        const totalOutboundOrders = outboundRecords.length;
        outboundRecords.forEach(record => {
            const countedModels = new Set();
            if (record.phoneModels) {
                record.phoneModels.forEach(phone => {
                    const modelName = phone.model || phone.name || '未知型号';
                    if (!modelStats[modelName]) {
                        modelStats[modelName] = { inbound: 0, outbound: 0, inboundOrders: 0, outboundOrders: 0 };
                    }
                    modelStats[modelName].outbound += phone.quantity || 0;
                    if (!countedModels.has(modelName)) {
                        modelStats[modelName].outboundOrders += 1;
                        countedModels.add(modelName);
                    }
                });
            }
        });

        // 转换为数组并排序
        const statsArray = Object.entries(modelStats).map(([model, stats]) => ({
            model,
            inbound: stats.inbound,
            inboundOrders: stats.inboundOrders,
            outbound: stats.outbound,
            outboundOrders: stats.outboundOrders,
            change: stats.inbound - stats.outbound
        })).sort((a, b) => (b.inbound + b.outbound) - (a.inbound + a.outbound));

        console.log('按型号统计完成:', statsArray);
        console.log('汇总 - 入库总数:', statsArray.reduce((sum, item) => sum + item.inbound, 0),
                    '入库独立订单数:', totalInboundOrders);

        return {
            date,
            stats: statsArray,
            totalInbound: statsArray.reduce((sum, item) => sum + item.inbound, 0),
            totalInboundOrders: totalInboundOrders,
            totalOutbound: statsArray.reduce((sum, item) => sum + item.outbound, 0),
            totalOutboundOrders: totalOutboundOrders
        };
    } catch (error) {
        console.error('按型号统计失败:', error);
        return null;
    }
}

/**
 * 根据 _id 查询单条记录
 * @param {string} recordId - 记录ID
 * @param {string} type - 记录类型：'inbound' 或 'outbound'
 * @returns {Object|null} 记录对象或null
 */
async function fetchRecordById(recordId, type) {
    const app = window.StateManager.getApp();

    if (!recordId || !type) {
        console.error('fetchRecordById: recordId 和 type 参数必填');
        return null;
    }

    try {
        const requestData = {
            type: type,
            _id: recordId,
            limit: 1
        };

        console.log('根据ID查询记录:', { _id: recordId, type });

        const result = await app.callFunction({
            name: 'queryRecords',
            data: { data: requestData }
        });

        const records = result.result?.data || [];
        
        if (records.length > 0) {
            console.log('查询到记录:', records[0]);
            return records[0];
        } else {
            console.log('未找到记录');
            return null;
        }
    } catch (error) {
        console.error('根据ID查询记录失败:', error);
        return null;
    }
}

/**
 * 查询操作日志
 * @param {string} cursor - 游标（首次查询不传）
 * @param {Object} filters - 过滤条件
 * @returns {Object} 查询结果
 */
async function fetchOperationLogs(cursor = null, filters = {}) {
    const app = window.StateManager.getApp();

    const requestData = {
        limit: 20  // 默认每页20条
    };

    // 游标分页
    if (cursor) {
        requestData.cursor = cursor;
    }

    // 筛选条件
    if (filters.operationType) {
        requestData.operationType = filters.operationType;
    }
    if (filters.logType) {
        requestData.logType = filters.logType;
    }
    if (filters.operator) {
        requestData.operator = filters.operator;
    }
    if (filters.startDate) {
        requestData.startDate = filters.startDate;
    }
    if (filters.endDate) {
        requestData.endDate = filters.endDate;
    }

    console.log('查询操作日志:', requestData);

    try {
        const result = await app.callFunction({
            name: 'getOperationLogs',
            data: requestData  // 注意：操作日志云函数直接接收参数，不需要 { data: ... } 包裹
        });

        console.log('操作日志结果:', result);

        // 根据云函数文档，返回字段为：success, data, cursor, hasMore, total
        const records = result.result?.data || [];
        const nextCursor = result.result?.cursor;
        const hasMore = result.result?.hasMore || false;
        const total = result.result?.total || 0;

        return {
            records: records,
            cursor: nextCursor,
            hasMore: hasMore,
            total: total
        };
    } catch (error) {
        console.error('查询操作日志失败:', error);
        throw error;
    }
}

/**
 * 保存操作日志
 * @param {string} operationType - 操作类型：'create'、'update'、'delete'
 * @param {string} logType - 日志类型：'inbound' 或 'outbound'
 * @param {string} logId - 关联的记录ID
 * @param {string} operationContent - 操作内容（客户姓名）
 * @param {string} operator - 操作人昵称
 */
async function saveOperationLog(operationType, logType, logId, operationContent, operator) {
    console.log('saveOperationLog 被调用，参数:', { operationType, logType, logId, operationContent, operator });
    const app = window.StateManager.getApp();

    try {
        const result = await app.callFunction({
            name: 'saveOperationLog',
            data: {
                operationType,
                logType,
                logId,
                operationContent,
                operator
            }
        });

        console.log('saveOperationLog 结果:', result);
        console.log('result.result:', result.result);
        console.log('result.result.success:', result.result?.success);
        console.log('result.result._id:', result.result?._id);
        
        // 返回完整的结果对象，包含 _id (操作日志ID)
        if (result.result && result.result.success) {
            const logId = result.result._id;
            console.log('成功获取操作日志ID:', logId);
            return {
                success: true,
                logId: logId  // 操作日志ID
            };
        }
        console.log('saveOperationLog 返回失败');
        return { success: false };
    } catch (error) {
        console.error('保存操作日志失败:', error);
        return { success: false };
    }
}

/**
 * 查询记录修改历史
 * @param {string} recordId - 记录ID
 * @returns {Object} 查询结果 { success, data, total }
 */
async function getRecordHistory(recordId) {
    const app = window.StateManager.getApp();

    console.log('查询修改历史 - recordId:', recordId);

    try {
        const result = await app.callFunction({
            name: 'getRecordHistory',
            data: {
                data: { recordId }
            }
        });

        console.log('修改历史 - 完整返回:', JSON.stringify(result, null, 2));
        console.log('修改历史 - result.result:', result.result);
        console.log('修改历史 - success:', result.result?.success);
        console.log('修改历史 - data:', result.result?.data);
        console.log('修改历史 - total:', result.result?.total);

        if (result.result) {
            return {
                success: result.result.success || false,
                data: result.result.data || [],
                total: result.result.total || 0,
                errMsg: result.result.errMsg || ''
            };
        }

        return { success: false, data: [], total: 0, errMsg: '返回结果为空' };
    } catch (error) {
        console.error('查询修改历史失败:', error);
        throw error;
    }
}

/**
 * 发送企业微信群机器人消息（通过云函数代理，解决CORS问题）
 * @param {string} title - 消息标题
 * @param {string} content - 消息内容
 * @param {string} type - 消息类型: 'text' 或 'markdown'
 * @returns {boolean} 是否发送成功
 */
async function sendWechatNotification(title, content, type = 'text') {
    const { WECHAT_WEBHOOK_URL, ENABLE_WECHAT_PUSH } = window.AppConfig;

    // 检查是否启用推送
    if (!ENABLE_WECHAT_PUSH || !WECHAT_WEBHOOK_URL) {
        console.log('企业微信推送未启用或未配置Webhook地址');
        return false;
    }

    try {
        const timestamp = new Date().toLocaleString('zh-CN');
        let messageContent;

        if (type === 'markdown') {
            messageContent = `### ${title}\n> ${content}\n> <font color="comment">时间: ${timestamp}</font>`;
        } else {
            messageContent = `【${title}】\n${content}\n\n时间: ${timestamp}`;
        }

        // 通过云函数代理发送，解决CORS问题
        const app = window.StateManager.getApp();
        const result = await app.callFunction({
            name: 'sendWechatNotification',
            data: {
                webhookUrl: WECHAT_WEBHOOK_URL,
                msgtype: type,
                content: messageContent
            }
        });

        if (result.result && result.result.success) {
            console.log('企业微信消息发送成功:', title);
            return true;
        } else {
            console.error('企业微信消息发送失败:', result.result);
            return false;
        }
    } catch (error) {
        console.error('企业微信推送异常:', error);
        return false;
    }
}

/**
 * 发送出入库记录变更通知
 * @param {string} action - 操作类型: 'add'(新增), 'update'(修改), 'delete'(删除)
 * @param {string} recordType - 记录类型: 'inbound'(入库), 'outbound'(出库)
 * @param {Object} record - 记录数据
 * @param {string} operationLogId - 操作日志ID (可选)
 */
async function notifyRecordChange(action, recordType, record, operationLogId = null) {
    console.log('notifyRecordChange 被调用');
    console.log('action:', action);
    console.log('recordType:', recordType);
    console.log('operationLogId:', operationLogId);
    
    const { CHANNEL_TYPE_MAP } = window.AppConfig;
    const typeName = recordType === 'inbound' ? '入库' : '出库';
    const actionName = action === 'add' ? '新增' : action === 'update' ? '修改' : '删除';

    let detailContent = '';
    if (action === 'delete') {
        detailContent = `客户: ${record.customerName || '未知'}`;
    } else {
        const date = record.inboundDate || record.outboundDate || '';
        const channelType = CHANNEL_TYPE_MAP[record.type] || record.type || '';
        const shopName = record.shopName || '';

        detailContent = `客户: ${record.customerName || '未知'}\n日期: ${date}\n渠道: ${channelType}\n店铺: ${shopName}`;

        // 如果有手机型号信息
        if (record.phoneModels && record.phoneModels.length > 0) {
            const modelsText = record.phoneModels
                .map(m => `${m.model} x ${m.quantity}`)
                .join(', ');
            detailContent += `\n型号: ${modelsText}`;
        }
    }
    
    // 如果有操作日志ID,添加到通知内容中
    if (operationLogId) {
        console.log('添加日志ID到通知内容:', operationLogId);
        detailContent += `\n\n日志ID: ${operationLogId}`;
    } else {
        console.log('没有日志ID,跳过添加');
    }
    
    console.log('最终通知内容:', detailContent);

    const title = `📦 出入库记录${actionName}`;
    const content = `${typeName}记录${actionName}\n\n${detailContent}`;

    return await sendWechatNotification(title, content, 'text');
}

// 导出 API
window.API = {
    initCloudBase,
    fetchInboundRecords,
    fetchOutboundRecords,
    fetchRecordById,
    deleteRecord,
    updateRecord,
    loadPhoneModels,
    loadPhoneBrands,
    addPhoneBrand,
    addPhoneModels,
    loadShopsByType,
    getRealImageUrl,
    fetchStatsData,
    fetchOperationLogs,
    saveOperationLog,
    getRecordHistory,
    sendWechatNotification,
    notifyRecordChange
};

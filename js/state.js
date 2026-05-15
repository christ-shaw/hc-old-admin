/**
 * 状态管理 - 分页状态、过滤条件、当前编辑记录
 */

// 入库记录分页状态
const inboundState = {
    currentPage: 1,
    totalRecords: 0,
    hasMore: true,
    currentRecords: [],
    nextCursor: null,
    currentFilters: {}
};

// 出库记录分页状态
const outboundState = {
    currentPage: 1,
    totalRecords: 0,
    hasMore: true,
    currentRecords: [],
    nextCursor: null,
    currentFilters: {}
};

// 当前编辑的记录
let currentEditingRecord = null;
let currentEditingType = null;

// 全局手机型号列表
let allPhoneModels = [];

// 全局手机品牌列表
let allPhoneBrands = [];

// 全局型号到品牌的映射缓存
let modelToBrandMap = {};

// 全局渠道列表
let allShops = [];

// 操作日志分页状态（使用游标分页）
let logsState = {
    records: [],
    cursor: null,        // 当前页游标
    cursorHistory: [],   // 游标历史，用于上一页
    currentPage: 1,
    hasMore: false,
    total: 0,
    currentFilters: {}
};

// 云开发实例
let db = null;
let app = null;

// 状态管理器
const StateManager = {
    // 入库状态
    getInboundState: () => inboundState,
    setInboundPage: (page) => { inboundState.currentPage = page; },
    setInboundCursor: (cursor) => { inboundState.nextCursor = cursor; },
    setInboundHasMore: (hasMore) => { inboundState.hasMore = hasMore; },
    setInboundRecords: (records, append = false) => {
        if (append) {
            inboundState.currentRecords = [...inboundState.currentRecords, ...records];
        } else {
            inboundState.currentRecords = records;
        }
        inboundState.totalRecords = inboundState.currentRecords.length;
    },
    setInboundFilters: (filters) => { inboundState.currentFilters = filters; },
    resetInbound: () => {
        inboundState.currentPage = 1;
        inboundState.totalRecords = 0;
        inboundState.hasMore = true;
        inboundState.currentRecords = [];
        inboundState.nextCursor = null;
        inboundState.currentFilters = {};
    },

    // 出库状态
    getOutboundState: () => outboundState,
    setOutboundPage: (page) => { outboundState.currentPage = page; },
    setOutboundCursor: (cursor) => { outboundState.nextCursor = cursor; },
    setOutboundHasMore: (hasMore) => { outboundState.hasMore = hasMore; },
    setOutboundRecords: (records, append = false) => {
        if (append) {
            outboundState.currentRecords = [...outboundState.currentRecords, ...records];
        } else {
            outboundState.currentRecords = records;
        }
        outboundState.totalRecords = outboundState.currentRecords.length;
    },
    setOutboundFilters: (filters) => { outboundState.currentFilters = filters; },
    resetOutbound: () => {
        outboundState.currentPage = 1;
        outboundState.totalRecords = 0;
        outboundState.hasMore = true;
        outboundState.currentRecords = [];
        outboundState.nextCursor = null;
        outboundState.currentFilters = {};
    },

    // 编辑状态
    getCurrentEditingRecord: () => currentEditingRecord,
    getCurrentEditingType: () => currentEditingType,
    setCurrentEditing: (record, type) => {
        currentEditingRecord = record;
        currentEditingType = type;
    },
    clearCurrentEditing: () => {
        currentEditingRecord = null;
        currentEditingType = null;
    },

    // 手机型号
    getPhoneModels: () => allPhoneModels,
    setPhoneModels: (models) => { allPhoneModels = models; },

    // 手机品牌
    getPhoneBrands: () => allPhoneBrands,
    setPhoneBrands: (brands) => { allPhoneBrands = brands; },

    // 型号到品牌映射
    getModelToBrandMap: () => modelToBrandMap,
    setModelToBrandMap: (map) => { modelToBrandMap = map; },

    // 渠道
    getShops: () => allShops,
    setShops: (shops) => { allShops = shops; },

    // 云开发实例
    getApp: () => app,
    setApp: (appInstance) => { app = appInstance; },
    getDb: () => db,
    setDb: (dbInstance) => { db = dbInstance; },

    // 日志状态
    getLogsState: () => logsState,
    setLogsState: (newState) => { logsState = { ...logsState, ...newState }; },
    resetLogs: () => { 
        logsState = { 
            records: [], 
            cursor: null,
            cursorHistory: [],
            currentPage: 1, 
            hasMore: false,
            total: 0,
            currentFilters: {}
        }; 
    }
};

// 导出状态管理器
window.StateManager = StateManager;

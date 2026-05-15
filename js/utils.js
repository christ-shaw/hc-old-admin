/**
 * 工具函数 - 日期格式化、数据处理等
 */

/**
 * 格式化日期
 * @param {string|Date} dateStr - 日期字符串或Date对象
 * @param {boolean} withTime - 是否包含时间
 * @returns {string} 格式化后的日期字符串
 */
function formatDate(dateStr, withTime = true) {
    if (!dateStr) return '-';
    
    // 处理云开发的 $date 对象
    const actualDateStr = typeof dateStr === 'object' && dateStr.$date ? dateStr.$date : dateStr;
    
    const date = new Date(actualDateStr);
    if (isNaN(date.getTime())) return '-';
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    if (withTime) {
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        return `${year}-${month}-${day} ${hours}:${minutes}`;
    }
    
    return `${year}-${month}-${day}`;
}

/**
 * 提取日期字符串中的日期部分（YYYY-MM-DD）
 * 专门用于统计数据，处理各种日期格式和时区问题
 * @param {string|Date|Object} dateInput - 日期输入（字符串、Date对象或云开发$date对象）
 * @returns {string} 日期部分（YYYY-MM-DD）
 */
function extractDateString(dateInput) {
    if (!dateInput) return null;

    try {
        // 处理云开发的 $date 对象
        const actualDateStr = typeof dateInput === 'object' && dateInput.$date ? dateInput.$date : dateInput;

        // 如果已经是 YYYY-MM-DD 格式，直接返回
        if (typeof actualDateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(actualDateStr)) {
            return actualDateStr;
        }

        // 如果包含时间部分，提取日期部分（考虑ISO格式和本地格式）
        if (typeof actualDateStr === 'string') {
            // 匹配 YYYY-MM-DD 格式（可能有时间部分）
            const match = actualDateStr.match(/^(\d{4}-\d{2}-\d{2})/);
            if (match) {
                return match[1];
            }
        }

        // 使用 Date 对象解析（考虑时区）
        const date = new Date(actualDateStr);
        if (isNaN(date.getTime())) return null;

        // 使用本地时间的年月日
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    } catch (error) {
        console.error('提取日期失败:', error, dateInput);
        return null;
    }
}

/**
 * 获取手机数量
 * @param {Object} record - 记录对象
 * @returns {number} 手机总数量
 */
function getTotalQuantity(record) {
    if (record.phoneModels && Array.isArray(record.phoneModels)) {
        return record.phoneModels.reduce((sum, item) => sum + (item.quantity || 0), 0);
    }
    return 0;
}

/**
 * 获取渠道类型文本
 * @param {string} channelType - 渠道类型代码
 * @returns {string} 渠道类型文本
 */
function getChannelTypeText(channelType) {
    if (!channelType) return '-';
    
    const typeMap = window.AppConfig.CHANNEL_TYPE_MAP;
    
    // 先尝试精确匹配
    if (typeMap[channelType]) {
        return typeMap[channelType];
    }
    
    // 尝试转换大小写
    const lowerKey = channelType.toLowerCase();
    if (typeMap[lowerKey]) {
        return typeMap[lowerKey];
    }
    
    return channelType;
}

/**
 * 显示错误信息
 * @param {HTMLElement|string} container - 容器元素或错误消息
 * @param {string} message - 错误消息（可选）
 */
function showError(container, message) {
    if (typeof container === 'string') {
        // 如果第一个参数是字符串，说明是直接显示错误消息
        alert(container);
        return;
    }
    if (container) {
        container.innerHTML = `<div class="error">${message}</div>`;
    }
}

// 导出工具函数
window.Utils = {
    formatDate,
    extractDateString,
    getTotalQuantity,
    getChannelTypeText,
    showError
};

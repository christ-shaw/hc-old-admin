/**
 * 配置文件 - 环境配置、常量定义
 */

// 导出配置（挂载到 window 对象）
window.AppConfig = {
    // 云开发环境ID
    ENV_ID: 'cloud1-8gvbotkt966e5e19',
    
    // 分页配置
    PAGE_SIZE: 10,
    
    // 渠道类型映射
    CHANNEL_TYPE_MAP: {
        'return': '归还',
        'afterSale': '售后',
        'recycle': '回收',
        'purchase': '采购',
        'normal': '正常'
    },

    // 企业微信群机器人Webhook配置
    // 在企业微信群中添加机器人后获取Webhook地址
    WECHAT_WEBHOOK_URL: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=d264c1c4-1c55-4dee-a4c9-e772460c8753',  // 形如: https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=xxxx-xxxx-xxxx
    
    // 是否启用企业微信推送
    ENABLE_WECHAT_PUSH: true
};

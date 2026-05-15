/**
 * 渲染层 - DOM操作、模板生成
 */

/**
 * 渲染记录列表
 */
function renderRecords(container, records, type, currentPage = 1, nextCursor = null) {
    const { PAGE_SIZE } = window.AppConfig;
    const Utils = window.Utils;
    const StateManager = window.StateManager;

    const table = document.createElement('table');

    // 表头
    const thead = document.createElement('thead');
    const dateLabel = type === 'inbound' ? '入库日期' : '出库日期';

    let headerHtml = `
        <tr>
            <th>${dateLabel}</th>
            <th>客户名称</th>`;

    if (type === 'inbound') {
        headerHtml += `
            <th>渠道名称</th>
            <th>渠道类型</th>`;
    }

    headerHtml += `
            <th>快递单号</th>
            <th>手机型号</th>
            <th>手机数量</th>
        </tr>`;

    thead.innerHTML = headerHtml;
    table.appendChild(thead);

    // 计算分页
    const totalRecords = records.length;
    const totalPages = Math.ceil(totalRecords / PAGE_SIZE);
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const endIndex = Math.min(startIndex + PAGE_SIZE, totalRecords);
    const pageRecords = records.slice(startIndex, endIndex);

    // 表体
    const tbody = document.createElement('tbody');
    pageRecords.forEach(record => {
        const row = document.createElement('tr');
        
        // 仅对入库记录检查异常状态
        if (type === 'inbound' && record.hasIssue === true) {
            row.classList.add('has-issue');
        }
        
        row.ondblclick = async () => {
            await showDetail(record, type);
        };

        const date = type === 'inbound' ? record.inboundDate : record.outboundDate;
        const formattedDate = Utils.formatDate(date, false);
        const quantity = Utils.getTotalQuantity(record);

        // 获取第一个手机型号显示
        const firstModel = record.phoneModels && record.phoneModels.length > 0
            ? record.phoneModels[0].model
            : '-';

        // 如果有多个型号，显示+号
        const modelCount = record.phoneModels ? record.phoneModels.length : 0;
        const modelDisplay = modelCount > 1
            ? `${firstModel} (+${modelCount - 1})`
            : firstModel;

        const name = record.customerName || '-';

        let rowHtml = `
            <td>${formattedDate}</td>
            <td>${name}</td>`;

        if (type === 'inbound') {
            const channelTypeText = Utils.getChannelTypeText(record.type);
            const shopDisplayName = record.shopName;

            rowHtml += `
                <td>${shopDisplayName}</td>
                <td>${channelTypeText || '-'}</td>`;
        }

        const trackingNumber = record.trackingNumber || '-';

        rowHtml += `
            <td>${trackingNumber}</td>
            <td>${modelDisplay}</td>
            <td>${quantity}</td>`;

        row.innerHTML = rowHtml;
        tbody.appendChild(row);
    });
    table.appendChild(tbody);

    container.innerHTML = '';
    container.appendChild(table);

    // 渲染分页控件
    const state = type === 'inbound' ? StateManager.getInboundState() : StateManager.getOutboundState();
    renderPagination(type, currentPage, totalPages, state.hasMore);
}

/**
 * 渲染分页控件
 */
function renderPagination(type, currentPage, totalPages, hasMore) {
    const paginationContainer = document.getElementById(`${type}-pagination`);
    if (!paginationContainer) return;

    let paginationHtml = `<div class="pagination">`;

    // 上一页按钮
    paginationHtml += `
        <button onclick="changePage('${type}', ${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>上一页</button>
    `;

    // 页码按钮
    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
            paginationHtml += `
                <button onclick="changePage('${type}', ${i})" ${i === currentPage ? 'class="active"' : ''}>${i}</button>
            `;
        } else if (i === currentPage - 3 || i === currentPage + 3) {
            paginationHtml += `<span class="pagination-info">...</span>`;
        }
    }

    // 下一页按钮
    const disableNext = currentPage === totalPages && !hasMore;
    console.log(`renderPagination - 下一页按钮是否禁用: ${disableNext}`);

    paginationHtml += `
        <button onclick="loadNextPage('${type}')" ${disableNext ? 'disabled' : ''}>下一页</button>
    `;

    // 如果还有更多数据，显示提示
    let pageText = `${currentPage}/${totalPages} 页`;
    if (hasMore) {
        pageText += ' (还有更多数据)';
    }
    paginationHtml += `<span class="pagination-info">${pageText}</span>`;
    paginationHtml += '</div>';

    paginationContainer.innerHTML = paginationHtml;
}

/**
 * 显示详情弹窗
 */
async function showDetail(record, type) {
    const modal = document.getElementById('detail-modal');
    const content = document.getElementById('detail-content');
    const Utils = window.Utils;
    const StateManager = window.StateManager;

    const typeText = type === 'inbound' ? '入库' : '出库';
    const typeClass = type === 'inbound' ? 'type-inbound' : 'type-outbound';

    console.log('记录详情（所有字段）:', Object.keys(record));
    console.log('完整记录数据:', record);
    
    // 构建详情内容
    let detailHtml = `
        <div class="detail-item">
            <div class="detail-label">类型</div>
            <div class="detail-value ${typeClass}"><span class="badge ${type === 'inbound' ? 'badge-inbound' : 'badge-outbound'}">${typeText}</span></div>
        </div>
    `;

    // 显示客户/供应商名称
    if (record.customerName) {
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">客户名称</div>
                <div class="detail-value">${record.customerName}</div>
            </div>
        `;
    }
    if (record.supplierName) {
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">供应商</div>
                <div class="detail-value">${record.supplierName}</div>
            </div>
        `;
    }

    // 显示渠道类型（仅入库记录）
    if (type === 'inbound') {
        const typeText = Utils.getChannelTypeText(record.type);
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">渠道类型</div>
                <div class="detail-value">${typeText || '未设置'}</div>
            </div>
        `;
    }

    // 显示渠道名称（仅入库记录）
    if (type === 'inbound' && record.shopName) {
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">渠道名称</div>
                <div class="detail-value">${record.shopName}</div>
            </div>
        `;
    }

    // 显示快递单号（仅入库记录）
    if (type === 'inbound') {
        const trackingNumber = record.trackingNumber || '';
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">快递单号</div>
                <div class="detail-value">${trackingNumber || '未填写'}</div>
            </div>
        `;
    }

    // 显示日期
    const dateLabel = type === 'inbound' ? '入库日期' : '出库日期';
    const dateValue = record.createTime?.$date || record.createTime || record.inboundDate || record.outboundDate;
    detailHtml += `
        <div class="detail-item">
            <div class="detail-label">${dateLabel}</div>
            <div class="detail-value">${Utils.formatDate(dateValue, false)}</div>
        </div>
    `;

    // 显示创建时间和更新时间
    if (record.createTime?.$date) {
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">创建时间</div>
                <div class="detail-value">${Utils.formatDate(record.createTime.$date)}</div>
            </div>
        `;
    }
    if (record.updateTime?.$date) {
        detailHtml += `
            <div class="detail-item">
                <div class="detail-label">更新时间</div>
                <div class="detail-value">${Utils.formatDate(record.updateTime.$date)}</div>
            </div>
        `;
    }

    // 显示手机型号列表
    if (record.phoneModels && record.phoneModels.length > 0) {
        detailHtml += `
            <div class="section-title">手机型号明细</div>
        `;
        record.phoneModels.forEach(phoneModel => {
            detailHtml += `
                <div class="detail-item">
                    <div class="detail-label">${phoneModel.model}</div>
                    <div class="detail-value">数量: ${phoneModel.quantity}</div>
                </div>
            `;
        });
    }

    // 显示手机照片
    if (record.phonePhotos && record.phonePhotos.length > 0) {
        detailHtml += `
            <div class="section-title">手机照片</div>
            <div class="photo-gallery" id="phone-gallery-${record._id}">
                <div class="loading">加载中...</div>
            </div>
        `;
    }

    // 显示包裹照片（仅入库记录）
    if (type === 'inbound' && record.packagePhotos && record.packagePhotos.length > 0) {
        detailHtml += `
            <div class="section-title">包裹照片</div>
            <div class="photo-gallery" id="package-gallery-${record._id}">
                <div class="loading">加载中...</div>
            </div>
        `;
    }

    // 显示备注（仅入库记录）
    if (type === 'inbound') {
        const remarkValue = record.remark || '';
        // 如果有异常，给 textarea 添加 has-issue 类
        console.log('详情弹窗 - 记录ID:', record._id, 'hasIssue:', record.hasIssue);
        const issueClass = record.hasIssue === true ? 'has-issue' : '';
        console.log('备注框样式类:', issueClass);
        detailHtml += `
            <div class="detail-item detail-remark">
                <div class="detail-label">备注</div>
                <div class="detail-value">
                    <textarea class="readonly-textarea ${issueClass}" readonly rows="3">${remarkValue}</textarea>
                </div>
            </div>
        `;
    }

    content.innerHTML = detailHtml;
    modal.classList.add('active');

    // 显示编辑和删除按钮
    document.getElementById('detail-edit-btn').style.display = 'inline-block';
    document.getElementById('detail-delete-btn').style.display = 'inline-block';

    // 保存当前编辑的记录信息
    StateManager.setCurrentEditing(record, type);

    // 异步加载照片
    if (record.phonePhotos && record.phonePhotos.length > 0) {
        await loadPhotos(record.phonePhotos, `phone-gallery-${record._id}`);
    }
    if (type === 'inbound' && record.packagePhotos && record.packagePhotos.length > 0) {
        await loadPhotos(record.packagePhotos, `package-gallery-${record._id}`);
    }
}

/**
 * 关闭弹窗
 */
function closeModal() {
    const modal = document.getElementById('detail-modal');
    modal.classList.remove('active');
}

/**
 * 打开图片预览
 */
function openImagePreview(url) {
    const newWindow = window.open('', '_blank');
    if (newWindow) {
        newWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>图片预览</title>
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    body { 
                        display: flex; 
                        flex-direction: column;
                        justify-content: center; 
                        align-items: center; 
                        min-height: 100vh; 
                        background: #1a1a1a;
                        overflow: hidden;
                    }
                    .toolbar {
                        position: fixed;
                        top: 0;
                        left: 0;
                        right: 0;
                        background: rgba(0,0,0,0.8);
                        padding: 10px;
                        display: flex;
                        justify-content: center;
                        gap: 10px;
                        z-index: 100;
                    }
                    .toolbar button {
                        background: #444;
                        color: white;
                        border: none;
                        padding: 8px 16px;
                        border-radius: 4px;
                        cursor: pointer;
                        font-size: 14px;
                        transition: background 0.2s;
                    }
                    .toolbar button:hover {
                        background: #666;
                    }
                    .toolbar button:active {
                        background: #888;
                    }
                    .image-container {
                        margin-top: 50px;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        width: 100%;
                        height: calc(100vh - 60px);
                    }
                    img { 
                        max-width: 90%; 
                        max-height: 90vh; 
                        object-fit: contain; 
                        transition: transform 0.3s ease;
                        cursor: grab;
                    }
                    img:active { cursor: grabbing; }
                    .zoom-info {
                        position: fixed;
                        bottom: 20px;
                        left: 50%;
                        transform: translateX(-50%);
                        background: rgba(0,0,0,0.7);
                        color: white;
                        padding: 5px 15px;
                        border-radius: 15px;
                        font-size: 12px;
                    }
                </style>
            </head>
            <body>
                <div class="toolbar">
                    <button onclick="rotateLeft()">↺ 左旋</button>
                    <button onclick="rotateRight()">↻ 右旋</button>
                    <button onclick="zoomIn()">🔍+ 放大</button>
                    <button onclick="zoomOut()">🔍- 缩小</button>
                    <button onclick="resetView()">↩ 重置</button>
                    <button onclick="downloadImage()">⬇ 下载</button>
                </div>
                <div class="image-container">
                    <img id="preview-img" src="${url}" alt="照片" draggable="false">
                </div>
                <div class="zoom-info" id="zoom-info">100%</div>
                <script>
                    let rotation = 0;
                    let scale = 1;
                    const img = document.getElementById('preview-img');
                    const zoomInfo = document.getElementById('zoom-info');
                    
                    function updateTransform() {
                        img.style.transform = 'rotate(' + rotation + 'deg) scale(' + scale + ')';
                        zoomInfo.textContent = Math.round(scale * 100) + '%';
                    }
                    
                    function rotateLeft() {
                        rotation -= 90;
                        updateTransform();
                    }
                    
                    function rotateRight() {
                        rotation += 90;
                        updateTransform();
                    }
                    
                    function zoomIn() {
                        if (scale < 3) {
                            scale += 0.25;
                            updateTransform();
                        }
                    }
                    
                    function zoomOut() {
                        if (scale > 0.25) {
                            scale -= 0.25;
                            updateTransform();
                        }
                    }
                    
                    function resetView() {
                        rotation = 0;
                        scale = 1;
                        updateTransform();
                    }
                    
                    function downloadImage() {
                        const a = document.createElement('a');
                        a.href = img.src;
                        a.download = 'image_' + Date.now() + '.jpg';
                        a.click();
                    }
                    
                    // 滚轮缩放
                    document.addEventListener('wheel', function(e) {
                        e.preventDefault();
                        if (e.deltaY < 0) {
                            zoomIn();
                        } else {
                            zoomOut();
                        }
                    }, { passive: false });
                    
                    // 拖拽移动
                    let isDragging = false;
                    let startX, startY, translateX = 0, translateY = 0;
                    
                    img.addEventListener('mousedown', function(e) {
                        isDragging = true;
                        startX = e.clientX - translateX;
                        startY = e.clientY - translateY;
                        img.style.cursor = 'grabbing';
                    });
                    
                    document.addEventListener('mousemove', function(e) {
                        if (isDragging) {
                            translateX = e.clientX - startX;
                            translateY = e.clientY - startY;
                            img.style.transform = 'rotate(' + rotation + 'deg) scale(' + scale + ') translate(' + (translateX/scale) + 'px, ' + (translateY/scale) + 'px)';
                        }
                    });
                    
                    document.addEventListener('mouseup', function() {
                        isDragging = false;
                        img.style.cursor = 'grab';
                    });
                    
                    // 键盘快捷键
                    document.addEventListener('keydown', function(e) {
                        switch(e.key) {
                            case 'ArrowLeft': rotateLeft(); break;
                            case 'ArrowRight': rotateRight(); break;
                            case '+': case '=': zoomIn(); break;
                            case '-': zoomOut(); break;
                            case '0': resetView(); break;
                        }
                    });
                </script>
            </body>
            </html>
        `);
        newWindow.document.close();
    } else {
        alert('请允许弹窗以查看图片');
        window.open(url, '_blank');
    }
}

/**
 * 异步加载照片
 */
async function loadPhotos(photoUrls, galleryId) {
    const gallery = document.getElementById(galleryId);
    if (!gallery) return;

    const API = window.API;

    try {
        const photoHtmls = await Promise.all(photoUrls.map(async (photoUrl) => {
            const httpUrl = await API.getRealImageUrl(photoUrl);
            return `
                <div class="photo-item" onclick="openImagePreview('${httpUrl}')">
                    <img src="${httpUrl}" alt="照片">
                </div>
            `;
        }));

        gallery.innerHTML = photoHtmls.join('');
    } catch (error) {
        console.error('加载照片失败:', error);
        gallery.innerHTML = '<div class="error">加载照片失败</div>';
    }
}

/**
 * 更新渠道名称下拉框选项
 */
function updateShopSelect(shops, selectedShopName) {
    const shopSelect = document.getElementById('edit-shopName');
    if (!shopSelect) return;

    if (shops && shops.length > 0) {
        shopSelect.innerHTML = shops.map(shop =>
            `<option value="${shop.name}" ${shop.name === selectedShopName ? 'selected' : ''}>${shop.name}</option>`
        ).join('');
    } else {
        shopSelect.innerHTML = '<option value="">暂无渠道</option>';
    }
}

/**
 * 打开编辑弹窗
 */
async function openEditModal() {
    const StateManager = window.StateManager;
    const API = window.API;
    
    const record = StateManager.getCurrentEditingRecord();
    const type = StateManager.getCurrentEditingType();
    
    if (!record) {
        alert('没有可编辑的记录');
        return;
    }

    const modal = document.getElementById('edit-modal');
    const content = document.getElementById('edit-content');

    const isInbound = type === 'inbound';
    const typeText = isInbound ? '入库' : '出库';

    // 获取手机型号列表(如果还没有获取过)
    if (StateManager.getPhoneModels().length === 0) {
        await API.loadPhoneModels();
    }

    // 获取手机品牌列表(如果还没有获取过)
    if (StateManager.getPhoneBrands().length === 0) {
        const brands = await API.loadPhoneBrands();
        StateManager.setPhoneBrands(brands);
    }

    // 获取渠道列表（如果是入库记录）
    let shopOptions = '';
    if (isInbound) {
        if (record.type) {
            shopOptions = '<option value="">加载中...</option>';
        } else {
            if (StateManager.getShops().length === 0) {
                // await loadShops();
            }
            const shops = StateManager.getShops();
            shopOptions = shops.map(shop =>
                `<option value="${shop.name}" ${record.shopName === shop.name ? 'selected' : ''}>${shop.name}</option>`
            ).join('');
            if (shopOptions === '') {
                shopOptions = '<option value="">暂无渠道</option>';
            }
        }
    }

    // 渠道类型选项
    const typeOptions = `
        <option value="return" ${record.type === 'return' ? 'selected' : ''}>归还</option>
        <option value="afterSale" ${record.type === 'afterSale' ? 'selected' : ''}>售后</option>
        <option value="recycle" ${record.type === 'recycle' ? 'selected' : ''}>回收</option>
        <option value="purchase" ${record.type === 'purchase' ? 'selected' : ''}>采购</option>
    `;

    // 构建编辑表单
    let editHtml = `
        <form id="edit-form">
            <div class="form-group">
                <label>客户名称 <span style="color: red;">*</span></label>
                <input type="text" id="edit-customerName" value="${record.customerName || ''}" required>
            </div>
    `;

    if (isInbound) {
        editHtml += `
            <div class="form-group">
                <label>入库日期 <span style="color: red;">*</span></label>
                <input type="date" id="edit-inboundDate" value="${record.inboundDate || record.createTime?.$date || ''}" required>
            </div>
            <div class="form-group">
                <label>渠道类型</label>
                <select id="edit-type">
                    ${typeOptions}
                </select>
            </div>
            <div class="form-group">
                <label>渠道名称</label>
                <select id="edit-shopName">
                    ${shopOptions}
                </select>
            </div>
            <div class="form-group">
                <label>快递单号</label>
                <input type="text" id="edit-trackingNumber" value="${record.trackingNumber || ''}">
            </div>
        `;
    } else {
        editHtml += `
            <div class="form-group">
                <label>出库日期 <span style="color: red;">*</span></label>
                <input type="date" id="edit-outboundDate" value="${record.outboundDate || record.createTime?.$date || ''}" required>
            </div>
        `;
    }

    editHtml += `
            <div class="form-group">
                <label>手机型号明细</label>
                <div id="edit-phoneModels">
                    <!-- 动态生成手机型号选择 -->
                </div>
                <button type="button" class="btn btn-secondary" onclick="addPhoneModel()" style="margin-top: 8px;">添加手机型号</button>
            </div>
        </form>
    `;

    content.innerHTML = editHtml;

    // 生成手机型号选择行
    const phoneModelsContainer = document.getElementById('edit-phoneModels');
    if (record.phoneModels && Array.isArray(record.phoneModels)) {
        // 按顺序创建每个型号选择器
        for (let i = 0; i < record.phoneModels.length; i++) {
            const phoneModel = record.phoneModels[i];
            const selectElement = await createPhoneModelSelect(phoneModel.model, phoneModel.quantity, i);
            phoneModelsContainer.appendChild(selectElement);
        }
    } else {
        const selectElement = await createPhoneModelSelect('', 1, 0);
        phoneModelsContainer.appendChild(selectElement);
    }

    // 初始化删除按钮状态
    updateDeleteButtonStates();

    // 添加渠道类型改变事件监听
    const typeSelect = document.getElementById('edit-type');
    if (typeSelect) {
        typeSelect.addEventListener('change', async function() {
            const selectedType = this.value;
            const shops = await API.loadShopsByType(selectedType);
            updateShopSelect(shops, '');
        });

        if (record.type) {
            const shops = await API.loadShopsByType(record.type);
            updateShopSelect(shops, record.shopName);
        }
    }

    modal.classList.add('active');
}

/**
 * 创建手机型号选择框(品牌-型号二级联动)
 */
async function createPhoneModelSelect(model = '', quantity = 1, index = 0) {
    const StateManager = window.StateManager;
    const allBrands = StateManager.getPhoneBrands();
    
    const div = document.createElement('div');
    div.className = 'phone-model-item';
    div.style.display = 'flex';
    div.style.gap = '8px';
    div.style.alignItems = 'center';
    div.style.marginBottom = '8px';

    // 品牌下拉框
    const brandSelect = document.createElement('select');
    brandSelect.className = 'phone-brand-select';
    brandSelect.innerHTML = '<option value="">请选择品牌</option>' + 
        allBrands.map(b => `<option value="${b}">${b}</option>`).join('');
    
    // 型号下拉框
    const modelSelect = document.createElement('select');
    modelSelect.className = 'phone-model-select';
    modelSelect.innerHTML = '<option value="">请先选择品牌</option>';
    
    // 数量输入框
    const quantityInput = document.createElement('input');
    quantityInput.type = 'number';
    quantityInput.className = 'phone-quantity';
    quantityInput.value = quantity;
    quantityInput.min = '1';
    quantityInput.placeholder = '数量';
    
    // 删除按钮（始终创建，仅1行时由 updateDeleteButtonStates 禁用）
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn btn-secondary phone-delete-btn';
    deleteBtn.innerHTML = '&times;';
    deleteBtn.onclick = function() { removePhoneModel(this); };
    div.appendChild(deleteBtn);

    // 组装元素
    div.appendChild(brandSelect);
    div.appendChild(modelSelect);
    div.appendChild(quantityInput);

    // 品牌选择变化事件
    brandSelect.addEventListener('change', async function() {
        const selectedBrand = this.value;
        if (selectedBrand) {
            // 加载该品牌的型号列表
            try {
                modelSelect.innerHTML = '<option value="">加载中...</option>';
                const models = await API.loadPhoneModels(selectedBrand);
                modelSelect.innerHTML = '<option value="">请选择型号</option>' +
                    models.map(m => `<option value="${m}">${m}</option>`).join('');
                
                // 如果有待设置的型号,设置它
                if (modelSelect.dataset.pendingModel) {
                    modelSelect.value = modelSelect.dataset.pendingModel;
                    delete modelSelect.dataset.pendingModel;
                }
            } catch (error) {
                console.error('加载型号失败:', error);
                modelSelect.innerHTML = '<option value="">加载失败</option>';
            }
        } else {
            modelSelect.innerHTML = '<option value="">请先选择品牌</option>';
        }
    });

    // 如果有现有型号,在后台推断品牌(不阻塞UI)
    if (model) {
        // 先将型号保存在dataset中
        modelSelect.dataset.pendingModel = model;
        
        // 异步推断品牌
        inferBrandFromModel(model).then(brand => {
            if (brand) {
                brandSelect.value = brand;
                // 触发change事件加载型号列表
                const event = new Event('change');
                brandSelect.dispatchEvent(event);
            }
        }).catch(error => {
            console.error('推断品牌失败:', error);
        });
    }

    return div;
}

/**
 * 从型号推断品牌(异步查找)
 */
async function inferBrandFromModel(model) {
    if (!model) return null;
    
    const allBrands = window.StateManager.getPhoneBrands();
    const modelToBrandMap = window.StateManager.getModelToBrandMap();
    
    // 如果已有缓存映射,直接使用
    if (modelToBrandMap && modelToBrandMap[model]) {
        return modelToBrandMap[model];
    }
    
    // 异步查找品牌(不阻塞UI)
    for (const brand of allBrands) {
        try {
            const models = await API.loadPhoneModels(brand);
            if (models.includes(model)) {
                // 缓存结果
                if (!modelToBrandMap) {
                    window.StateManager.setModelToBrandMap({});
                }
                const map = window.StateManager.getModelToBrandMap();
                map[model] = brand;
                return brand;
            }
        } catch (error) {
            console.error(`查询品牌 ${brand} 的型号失败:`, error);
        }
    }
    
    return null;
}

/**
 * 更新手机型号数量
 */
function updatePhoneModelQuantity(select) {
    const quantityInput = select.parentElement.querySelector('.phone-quantity');
    const selectedModel = select.value;
    const currentRecord = window.StateManager.getCurrentEditingRecord();

    if (currentRecord.phoneModels && Array.isArray(currentRecord.phoneModels)) {
        const phoneModel = currentRecord.phoneModels.find(pm => pm.model === selectedModel);
        if (phoneModel) {
            quantityInput.value = phoneModel.quantity;
        }
    }
}

/**
 * 添加手机型号
 */
async function addPhoneModel() {
    const phoneModelsContainer = document.getElementById('edit-phoneModels');
    const currentIndex = phoneModelsContainer.children.length;
    const selectElement = await createPhoneModelSelect('', 1, currentIndex);
    phoneModelsContainer.appendChild(selectElement);
    updateDeleteButtonStates();
}

/**
 * 删除手机型号
 */
function removePhoneModel(button) {
    button.parentElement.remove();
    updateDeleteButtonStates();
}

/**
 * 更新删除按钮状态：仅1行时禁用，2行及以上时启用
 */
function updateDeleteButtonStates() {
    const phoneModelsContainer = document.getElementById('edit-phoneModels');
    if (!phoneModelsContainer) return;

    const rows = phoneModelsContainer.children;
    const hasMultipleRows = rows.length > 1;

    for (let i = 0; i < rows.length; i++) {
        const deleteBtn = rows[i].querySelector('.phone-delete-btn');
        if (deleteBtn) {
            deleteBtn.disabled = !hasMultipleRows;
        }
    }
}

/**
 * 关闭编辑弹窗
 */
function closeEditModal() {
    const modal = document.getElementById('edit-modal');
    modal.classList.remove('active');
}

/**
 * 切换标签页
 */
function switchTab(tabName) {
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });

    if (tabName === 'inbound') {
        document.querySelector('.nav-tab:nth-child(1)').classList.add('active');
        document.getElementById('tab-inbound').classList.add('active');
    } else if (tabName === 'outbound') {
        document.querySelector('.nav-tab:nth-child(2)').classList.add('active');
        document.getElementById('tab-outbound').classList.add('active');
    } else if (tabName === 'stats') {
        document.querySelector('.nav-tab:nth-child(3)').classList.add('active');
        document.getElementById('tab-stats').classList.add('active');
        // 设置默认日期为今天
        const dateInput = document.getElementById('stats-date');
        if (dateInput && !dateInput.value) {
            const today = new Date().toISOString().split('T')[0];
            dateInput.value = today;
        }
    } else if (tabName === 'logs') {
        document.querySelector('.nav-tab:nth-child(4)').classList.add('active');
        document.getElementById('tab-logs').classList.add('active');
        // 触发日志数据加载
        if (window.loadLogsData) {
            window.loadLogsData();
        }
    }

    console.log('切换到标签页:', tabName);
}

// 图表实例
let statsChart = null;

/**
 * 加载按型号统计的数据
 */
async function loadPhoneModelStats() {
    const dateInput = document.getElementById('stats-date');
    const tbody = document.getElementById('phone-model-stats-body');
    const orderTbody = document.getElementById('order-stats-body');

    if (!dateInput || !tbody) return;

    const date = dateInput.value;
    if (!date) {
        tbody.innerHTML = '<tr><td colspan="3" class="empty-message">请选择日期查询</td></tr>';
        if (orderTbody) orderTbody.innerHTML = '<tr><td colspan="2" class="empty-message">请选择日期查询</td></tr>';
        return;
    }

    tbody.innerHTML = '<tr><td colspan="3" class="empty-message">加载中...</td></tr>';
    if (orderTbody) orderTbody.innerHTML = '<tr><td colspan="2" class="empty-message">加载中...</td></tr>';

    try {
        const stats = await getPhoneModelStats(date);

        if (!stats || stats.stats.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" class="empty-message">该日期无出入库记录</td></tr>';
            if (orderTbody) orderTbody.innerHTML = '<tr><td colspan="2" class="empty-message">该日期无出入库记录</td></tr>';
            return;
        }

        tbody.innerHTML = stats.stats.map(item => `
            <tr>
                <td><strong>${item.model}</strong></td>
                <td class="inbound-col">${item.inbound}</td>
                <td class="outbound-col">${item.outbound}</td>
            </tr>
        `).join('');

        // 添加汇总行
        tbody.innerHTML += `
            <tr style="background: #fafafa; font-weight: bold;">
                <td>合计</td>
                <td class="inbound-col">${stats.totalInbound}</td>
                <td class="outbound-col">${stats.totalOutbound}</td>
            </tr>
        `;

        // 渲染订单数统计表格
        if (orderTbody) {
            orderTbody.innerHTML = `
                <tr>
                    <td><span class="type-inbound">📦 入库订单</span></td>
                    <td class="inbound-col" style="font-weight: bold;">${stats.totalInboundOrders}</td>
                </tr>
                <tr>
                    <td><span class="type-outbound">📤 出库订单</span></td>
                    <td class="outbound-col" style="font-weight: bold;">${stats.totalOutboundOrders}</td>
                </tr>
            `;
        }
    } catch (error) {
        console.error('加载型号统计失败:', error);
        tbody.innerHTML = '<tr><td colspan="3" class="empty-message">加载失败，请重试</td></tr>';
        if (orderTbody) orderTbody.innerHTML = '<tr><td colspan="2" class="empty-message">加载失败，请重试</td></tr>';
    }
}

/**
 * 渲染统计图表（保留但不再使用）
 */
function renderStatsChart(stats) {
    // 该函数已弃用，功能被 loadPhoneModelStats 替代
    console.log('renderStatsChart 已弃用，请使用 loadPhoneModelStats');
}

/**
 * 渲染错误信息
 */
function renderError(container, message) {
    if (container) {
        container.innerHTML = `<div class="error">${message}</div>`;
    }
}

/**
 * 渲染操作日志列表
 */
function renderLogs(container, records, currentPage = 1, cursor = null, hasMore = false, total = 0) {
    const Utils = window.Utils;
    const StateManager = window.StateManager;

    const table = document.createElement('table');

    // 表头
    const thead = document.createElement('thead');
    thead.innerHTML = `
        <tr>
            <th>日志ID</th>
            <th>操作时间</th>
            <th>操作人</th>
            <th>操作类型</th>
            <th>日志类型</th>
            <th>操作内容</th>
        </tr>
    `;
    table.appendChild(thead);

    // 表体
    const tbody = document.createElement('tbody');

    if (records && records.length > 0) {
        records.forEach(record => {
            const tr = document.createElement('tr');
            
            // 操作类型映射
            const operationTypeMap = {
                'create': '创建',
                'update': '更新',
                'delete': '删除'
            };
            
            // 日志类型映射
            const logTypeMap = {
                'inbound': '入库',
                'outbound': '出库'
            };
            
            const operationTypeText = operationTypeMap[record.operationType] || record.operationType;
            const logTypeText = logTypeMap[record.logType] || record.logType;
            const operationTime = Utils.formatDate(record.operationTime || record.createTime?.$date);
            
            tr.innerHTML = `
                <td title="${record._id || ''}" style="font-family: monospace; font-size: 12px; color: #666;">${record._id || '-'}</td>
                <td>${operationTime}</td>
                <td>${record.operator || '-'}</td>
                <td><span class="tag tag-${record.operationType}">${operationTypeText}</span></td>
                <td><span class="tag tag-${record.logType}">${logTypeText}</span></td>
                <td title="${record.operationContent || ''}">${record.operationContent || '-'}</td>
            `;
            
            // 为 create 类型的行添加双击事件，查询原始记录
            console.log('日志记录完整数据:', JSON.stringify(record, null, 2));
            console.log('logId 字段:', record.logId, '_id 字段:', record._id);
            
            if (record.operationType === 'create') {
                if (record.logId) {
                    tr.style.cursor = 'pointer';
                    tr.title = '双击查看原始记录';
                    tr.classList.add('clickable-row');
                    tr.ondblclick = async () => {
                        console.log('双击触发，准备查询:', record.logId, record.logType);
                        await showLogRecordDetail(record.logId, record.logType);
                    };
                } else {
                    console.warn('create 类型日志缺少 logId:', record);
                }
            } else if (record.operationType === 'update') {
                // 为 update 类型的行添加双击事件，查询修改历史
                if (record.logId) {
                    tr.style.cursor = 'pointer';
                    tr.title = '双击查看修改历史';
                    tr.classList.add('clickable-row');
                    tr.ondblclick = async () => {
                        console.log('双击触发，准备查询修改历史:', record.logId);
                        await showRecordHistory(record.logId, record.logType);
                    };
                } else {
                    console.warn('update 类型日志缺少 logId，记录ID:', record._id, '完整数据:', record);
                    tr.title = '日志记录缺少关联ID';
                    tr.style.opacity = '0.5';
                }
            }
            
            tbody.appendChild(tr);
        });

        // 更新状态
        const logsState = StateManager.getLogsState();
        logsState.records = records;
        logsState.currentPage = currentPage;
        logsState.cursor = cursor;
        logsState.hasMore = hasMore;
        logsState.total = total;
        
        // 保存游标历史（用于上一页）
        if (cursor && currentPage > logsState.cursorHistory.length) {
            logsState.cursorHistory.push(cursor);
        }
    } else {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="6" class="no-data">暂无操作日志</td>`;
        tbody.appendChild(tr);
    }

    table.appendChild(tbody);

    // 清空容器并添加表格
    container.innerHTML = '';
    container.appendChild(table);

    // 渲染分页
    const paginationContainer = document.getElementById('logs-pagination');
    if (paginationContainer) {
        renderLogsPagination(paginationContainer, currentPage, cursor, hasMore, total);
    }
}

/**
 * 渲染日志分页控件（游标分页）
 */
function renderLogsPagination(container, currentPage, cursor, hasMore, total) {
    const StateManager = window.StateManager;
    const logsState = StateManager.getLogsState();

    const paginationDiv = document.createElement('div');
    paginationDiv.className = 'pagination';

    // 上一页按钮 - 从历史记录获取上一页游标
    const prevButton = document.createElement('button');
    prevButton.className = 'btn btn-secondary';
    prevButton.textContent = '上一页';
    prevButton.disabled = currentPage <= 1;
    // 上一页的游标是历史记录中的前一个（当前页的前一个）
    const prevCursor = currentPage > 2 ? logsState.cursorHistory[currentPage - 3] : null;
    prevButton.onclick = () => changeLogsPage(currentPage - 1, prevCursor);

    // 下一页按钮 - 使用当前返回的游标
    const nextButton = document.createElement('button');
    nextButton.className = 'btn btn-secondary';
    nextButton.textContent = '下一页';
    nextButton.disabled = !hasMore;
    nextButton.onclick = () => changeLogsPage(currentPage + 1, cursor);

    // 分页信息
    const pageInfo = document.createElement('span');
    pageInfo.className = 'pagination-info';
    pageInfo.textContent = `第 ${currentPage} 页 (共 ${total} 条)`;

    paginationDiv.appendChild(prevButton);
    paginationDiv.appendChild(pageInfo);
    paginationDiv.appendChild(nextButton);

    container.innerHTML = '';
    container.appendChild(paginationDiv);
}

// 导出渲染函数
window.Render = {
    renderRecords,
    renderPagination,
    showDetail,
    closeModal,
    openImagePreview,
    loadPhotos,
    openEditModal,
    createPhoneModelSelect,
    updatePhoneModelQuantity,
    addPhoneModel,
    removePhoneModel,
    closeEditModal,
    switchTab,
    renderStatsChart,
    renderLogs,
    renderLogsPagination,
    renderError,
    loadPhoneModelStats
};

// HTML onclick 直接调用的函数需要单独挂载到 window
window.switchTab = switchTab;
window.closeModal = closeModal;
window.openEditModal = openEditModal;
window.closeEditModal = closeEditModal;
window.updatePhoneModelQuantity = updatePhoneModelQuantity;
window.addPhoneModel = addPhoneModel;
window.removePhoneModel = removePhoneModel;
window.loadPhoneModelStats = loadPhoneModelStats;

/**
 * 切换日志分页（游标分页）
 */
async function changeLogsPage(page, cursor = null) {
    const StateManager = window.StateManager;
    const Render = window.Render;
    const API = window.API;

    if (page < 1) return;

    const logsState = StateManager.getLogsState();
    const filters = logsState.currentFilters;

    console.log('切换到日志第', page, '页, 游标:', cursor);

    const result = await API.fetchOperationLogs(cursor, filters);
    if (result) {
        const container = document.getElementById('logs-list');
        Render.renderLogs(container, result.records, page, result.cursor, result.hasMore, result.total);
    }
}

window.changeLogsPage = changeLogsPage;

/**
 * 从操作日志双击查询原始记录详情
 * @param {string} logId - 操作日志关联的记录ID
 * @param {string} logType - 日志类型：'inbound' 或 'outbound'
 */
async function showLogRecordDetail(logId, logType) {
    const API = window.API;

    console.log('双击查询原始记录:', { logId, logType });

    try {
        // 显示加载提示
        const modal = document.getElementById('detail-modal');
        const content = document.getElementById('detail-content');
        content.innerHTML = '<div class="loading">加载中...</div>';
        modal.classList.add('active');

        // 隐藏编辑和删除按钮
        document.getElementById('detail-edit-btn').style.display = 'none';
        document.getElementById('detail-delete-btn').style.display = 'none';

        // 查询原始记录
        const record = await API.fetchRecordById(logId, logType);

        if (record) {
            // 直接显示原始记录数据
            const logTypeText = logType === 'inbound' ? '入库' : '出库';
            content.innerHTML = `
                <div class="raw-record-detail">
                    <h3>${logTypeText}记录原始数据</h3>
                    <pre class="raw-json">${JSON.stringify(record, null, 2)}</pre>
                </div>
            `;
            console.log('原始记录数据:', record);
        } else {
            content.innerHTML = '<div class="error">未找到原始记录，可能已被删除</div>';
        }
    } catch (error) {
        console.error('查询原始记录失败:', error);
        const content = document.getElementById('detail-content');
        content.innerHTML = '<div class="error">查询失败: ' + error.message + '</div>';
    }
}

window.showLogRecordDetail = showLogRecordDetail;

/**
 * 字段名中文映射
 */
const fieldNameMap = {
    'customerName': '客户名称',
    'inboundDate': '入库日期',
    'outboundDate': '出库日期',
    'shopName': '渠道名称',
    'shopId': '渠道ID',
    'type': '渠道类型',
    'trackingNumber': '快递单号',
    'phoneModels': '手机型号',
    'packagePhotos': '包裹照片',
    'phonePhotos': '手机照片',
    'remark': '备注',
    'status': '状态'
};

/**
 * 格式化值显示
 */
function formatValue(value) {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
}

/**
 * 显示记录修改历史
 * @param {string} recordId - 记录ID
 * @param {string} recordType - 记录类型：'inbound' 或 'outbound'
 */
async function showRecordHistory(recordId, recordType) {
    const API = window.API;
    const Utils = window.Utils;

    console.log('查询修改历史:', { recordId, recordType });

    // 验证 recordId
    if (!recordId) {
        alert('日志记录缺少关联的记录ID，无法查询修改历史');
        console.error('recordId 为空，无法查询修改历史');
        return;
    }

    try {
        // 显示加载提示
        const modal = document.getElementById('detail-modal');
        const content = document.getElementById('detail-content');
        content.innerHTML = '<div class="loading">加载中...</div>';
        modal.classList.add('active');

        // 隐藏编辑和删除按钮
        document.getElementById('detail-edit-btn').style.display = 'none';
        document.getElementById('detail-delete-btn').style.display = 'none';

        // 查询修改历史
        const result = await API.getRecordHistory(recordId);

        if (result.success && result.data && result.data.length > 0) {
            const typeText = recordType === 'inbound' ? '入库' : '出库';
            
            let historyHtml = `
                <div class="record-history">
                    <h3>${typeText}记录修改历史</h3>
                    <p class="history-summary">共 ${result.total} 次修改</p>
            `;

            // 按时间倒序展示每次修改
            result.data.forEach((history, index) => {
                const modifiedAt = Utils.formatDate(history.modifiedAt?.$date || history.modifiedAt);
                const modifiedBy = history.modifiedBy || '未知';
                
                historyHtml += `
                    <div class="history-item">
                        <div class="history-header">
                            <span class="history-index">第 ${result.data.length - index} 次修改</span>
                            <span class="history-time">${modifiedAt}</span>
                            <span class="history-operator">操作人: ${modifiedBy}</span>
                        </div>
                        <table class="changes-table">
                            <thead>
                                <tr>
                                    <th>字段</th>
                                    <th>旧值</th>
                                    <th>新值</th>
                                </tr>
                            </thead>
                            <tbody>
                `;

                // 展示变更字段
                if (history.changes && history.changes.length > 0) {
                    history.changes.forEach(change => {
                        const fieldName = fieldNameMap[change.field] || change.field;
                        const oldValue = formatValue(change.oldValue);
                        const newValue = formatValue(change.newValue);
                        
                        historyHtml += `
                            <tr>
                                <td class="field-name">${fieldName}</td>
                                <td class="old-value"><pre>${oldValue}</pre></td>
                                <td class="new-value"><pre>${newValue}</pre></td>
                            </tr>
                        `;
                    });
                } else {
                    historyHtml += `<tr><td colspan="3">无变更详情</td></tr>`;
                }

                historyHtml += `
                            </tbody>
                        </table>
                    </div>
                `;
            });

            historyHtml += '</div>';
            content.innerHTML = historyHtml;
        } else {
            content.innerHTML = '<div class="no-data">暂无修改历史记录</div>';
        }
    } catch (error) {
        console.error('查询修改历史失败:', error);
        const content = document.getElementById('detail-content');
        content.innerHTML = '<div class="error">查询失败: ' + error.message + '</div>';
    }
}

window.showRecordHistory = showRecordHistory;

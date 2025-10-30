// 全局变量
let turbinesData = [];
let weatherData = [];
let scheduleData = null;
let canvas, ctx;

// 初始化
window.addEventListener('DOMContentLoaded', () => {
    initCanvas();
    initDateTime();
    loadDataFromBackend();
    startDataRefresh();
    initCharts();
});

// 初始化Canvas
function initCanvas() {
    canvas = document.getElementById('windfarmCanvas');
    ctx = canvas.getContext('2d');
    
    // 设置canvas尺寸
    const container = document.querySelector('.windfarm-container');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    
    // 监听窗口大小变化
    window.addEventListener('resize', () => {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
        drawWindfarm();
    });
    
    // 添加鼠标事件
    canvas.addEventListener('click', handleCanvasClick);
    canvas.addEventListener('mousemove', handleCanvasHover);
}

// 初始化日期时间
function initDateTime() {
    function updateDateTime() {
        const now = new Date();
        const dateStr = now.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            weekday: 'short'
        });
        const timeStr = now.toLocaleTimeString('zh-CN', { hour12: false });
        document.getElementById('datetime').textContent = `${dateStr} ${timeStr}`;
    }
    updateDateTime();
    setInterval(updateDateTime, 1000);
}

// 从Python后端加载数据
async function loadDataFromBackend() {
    try {
        // 加载风机数据
        const turbinesResponse = await fetch('http://localhost:5000/api/turbines');
        if (turbinesResponse.ok) {
            turbinesData = await turbinesResponse.json();
            updateTurbineStats();
            drawWindfarm();
        }
        
        // 加载天气数据
        const weatherResponse = await fetch('http://localhost:5000/api/weather');
        if (weatherResponse.ok) {
            weatherData = await weatherResponse.json();
            updateWeatherInfo();
        }
        
        // 加载调度数据
        const scheduleResponse = await fetch('http://localhost:5000/api/schedule');
        if (scheduleResponse.ok) {
            scheduleData = await scheduleResponse.json();
            updateScheduleInfo();
        }
        
        // 加载统计数据
        const statsResponse = await fetch('http://localhost:5000/api/stats');
        if (statsResponse.ok) {
            const stats = await statsResponse.json();
            updateStats(stats);
        }
    } catch (error) {
        console.error('数据加载失败，使用模拟数据:', error);
        loadMockData();
    }
}

// 加载模拟数据（用于测试）
function loadMockData() {
    // 模拟风机数据
    turbinesData = [];
    const PORT_DISTANCE = 30;
    const FIELD_CENTER_X = PORT_DISTANCE / Math.sqrt(2);
    const FIELD_CENTER_Y = PORT_DISTANCE / Math.sqrt(2);
    const FIELD_SIZE = 5;
    const FIELD_OFFSET_X = FIELD_CENTER_X - FIELD_SIZE / 2;
    const FIELD_OFFSET_Y = FIELD_CENTER_Y - FIELD_SIZE / 2;
    
    for (let i = 0; i < 16; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const x = FIELD_OFFSET_X + col * (FIELD_SIZE / 3) + Math.random() * 0.3;
        const y = FIELD_OFFSET_Y + row * (FIELD_SIZE / 3) + Math.random() * 0.3;
        
        const faultProb = Math.random();
        const fault = faultProb < 0.3 ? 1 : 0;
        const status = fault ? 'fault' : (faultProb < 0.4 ? 'maintenance' : (faultProb < 0.5 ? 'stopped' : 'running'));
        
        turbinesData.push({
            id: `G10${31 + i}`,
            x_km: x,
            y_km: y,
            fault: fault,
            status: status,
            priority: ['High', 'Medium', 'Low'][Math.floor(Math.random() * 3)],
            power_mw: fault ? 0 : 8 + Math.random() * 4,
            type: i === 0 ? 'Floating' : 'Fixed'
        });
    }
    
    updateTurbineStats();
    drawWindfarm();
    updateMockStats();
}

// 绘制风场
function drawWindfarm() {
    if (!ctx || !canvas) return;
    
    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    if (turbinesData.length === 0) return;
    
    // 计算缩放比例
    const padding = 50;
    const PORT_X = 0, PORT_Y = 0;
    const maxX = Math.max(...turbinesData.map(t => t.x_km));
    const maxY = Math.max(...turbinesData.map(t => t.y_km));
    const scaleX = (canvas.width - padding * 2) / maxX;
    const scaleY = (canvas.height - padding * 2) / maxY;
    const scale = Math.min(scaleX, scaleY);
    
    // 转换坐标函数
    const toCanvasX = (x) => padding + x * scale;
    const toCanvasY = (y) => canvas.height - padding - y * scale;
    
    // 绘制网格背景
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
        const x = padding + (canvas.width - padding * 2) * i / 10;
        const y = padding + (canvas.height - padding * 2) * i / 10;
        
        ctx.beginPath();
        ctx.moveTo(x, padding);
        ctx.lineTo(x, canvas.height - padding);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(canvas.width - padding, y);
        ctx.stroke();
    }
    
    // 绘制港口
    const portX = toCanvasX(PORT_X);
    const portY = toCanvasY(PORT_Y);
    ctx.fillStyle = '#0099ff';
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#0099ff';
    ctx.fillRect(portX - 15, portY - 15, 30, 30);
    ctx.shadowBlur = 0;
    
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('港口', portX, portY + 35);
    
    // 绘制风场中心
    const PORT_DISTANCE = 30;
    const centerX = toCanvasX(PORT_DISTANCE / Math.sqrt(2));
    const centerY = toCanvasY(PORT_DISTANCE / Math.sqrt(2));
    
    ctx.strokeStyle = 'rgba(255, 170, 0, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - 15, centerY);
    ctx.lineTo(centerX + 15, centerY);
    ctx.moveTo(centerX, centerY - 15);
    ctx.lineTo(centerX, centerY + 15);
    ctx.stroke();
    
    // 绘制港口到风场中心的连线
    ctx.strokeStyle = 'rgba(0, 180, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(portX, portY);
    ctx.lineTo(centerX, centerY);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // 绘制港口到故障风机的连线
    turbinesData.filter(t => t.fault === 1).forEach(turbine => {
        const tx = toCanvasX(turbine.x_km);
        const ty = toCanvasY(turbine.y_km);
        
        ctx.strokeStyle = 'rgba(255, 50, 50, 0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(portX, portY);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
    });
    
    // 绘制风机
    turbinesData.forEach((turbine, index) => {
        const x = toCanvasX(turbine.x_km);
        const y = toCanvasY(turbine.y_km);
        
        // 根据状态设置颜色
        let color, shadowColor;
        switch (turbine.status) {
            case 'running':
                color = '#00ff88';
                shadowColor = '#00ff88';
                break;
            case 'stopped':
                color = '#ffaa00';
                shadowColor = '#ffaa00';
                break;
            case 'fault':
                color = '#ff3333';
                shadowColor = '#ff3333';
                break;
            case 'maintenance':
                color = '#00d4ff';
                shadowColor = '#00d4ff';
                break;
            default:
                color = '#00ff88';
                shadowColor = '#00ff88';
        }
        
        // 绘制风机圆圈
        ctx.fillStyle = color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = shadowColor;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        
        // 绘制风机编号
        ctx.fillStyle = '#fff';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(turbine.id, x, y - 15);
        
        // 存储风机位置用于点击检测
        turbine._canvasX = x;
        turbine._canvasY = y;
    });
    
    // 绘制图例
    drawLegend();
}

// 绘制图例
function drawLegend() {
    const legendX = canvas.width - 150;
    const legendY = 30;
    const legends = [
        { label: '正常运行', color: '#00ff88' },
        { label: '停机', color: '#ffaa00' },
        { label: '故障', color: '#ff3333' },
        { label: '维护', color: '#00d4ff' }
    ];
    
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    
    legends.forEach((legend, i) => {
        const y = legendY + i * 25;
        
        // 绘制圆点
        ctx.fillStyle = legend.color;
        ctx.beginPath();
        ctx.arc(legendX, y, 6, 0, Math.PI * 2);
        ctx.fill();
        
        // 绘制文字
        ctx.fillStyle = '#fff';
        ctx.fillText(legend.label, legendX + 15, y + 4);
    });
}

// 处理Canvas点击
function handleCanvasClick(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // 检查是否点击了风机
    for (const turbine of turbinesData) {
        if (!turbine._canvasX) continue;
        
        const dx = x - turbine._canvasX;
        const dy = y - turbine._canvasY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < 15) {
            showTurbineDetail(turbine);
            break;
        }
    }
}

// 处理Canvas鼠标悬停
function handleCanvasHover(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    let hoverFound = false;
    for (const turbine of turbinesData) {
        if (!turbine._canvasX) continue;
        
        const dx = x - turbine._canvasX;
        const dy = y - turbine._canvasY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < 15) {
            canvas.style.cursor = 'pointer';
            hoverFound = true;
            break;
        }
    }
    
    if (!hoverFound) {
        canvas.style.cursor = 'default';
    }
}

// 显示风机详情
function showTurbineDetail(turbine) {
    const detailDiv = document.getElementById('turbineDetail');
    const titleSpan = document.getElementById('detailTitle');
    const contentDiv = document.getElementById('detailContent');
    
    titleSpan.textContent = `${turbine.id} 详细信息`;
    
    const statusText = {
        'running': '正常运行',
        'stopped': '停机',
        'fault': '故障',
        'maintenance': '维护中'
    }[turbine.status] || '未知';
    
    const priorityText = {
        'High': '高',
        'Medium': '中',
        'Low': '低'
    }[turbine.priority] || '未知';
    
    contentDiv.innerHTML = `
        <div style="margin-bottom: 15px;">
            <div style="color: rgba(255,255,255,0.7); font-size: 14px; margin-bottom: 5px;">风机编号</div>
            <div style="color: #00ff88; font-size: 18px; font-weight: bold;">${turbine.id}</div>
        </div>
        <div style="margin-bottom: 15px;">
            <div style="color: rgba(255,255,255,0.7); font-size: 14px; margin-bottom: 5px;">运行状态</div>
            <div style="color: #00d4ff; font-size: 16px;">${statusText}</div>
        </div>
        <div style="margin-bottom: 15px;">
            <div style="color: rgba(255,255,255,0.7); font-size: 14px; margin-bottom: 5px;">当前功率</div>
            <div style="color: #00ff88; font-size: 16px;">${turbine.power_mw.toFixed(2)} MW</div>
        </div>
        <div style="margin-bottom: 15px;">
            <div style="color: rgba(255,255,255,0.7); font-size: 14px; margin-bottom: 5px;">维修优先级</div>
            <div style="color: #ffaa00; font-size: 16px;">${priorityText}</div>
        </div>
        <div style="margin-bottom: 15px;">
            <div style="color: rgba(255,255,255,0.7); font-size: 14px; margin-bottom: 5px;">风机类型</div>
            <div style="color: #00d4ff; font-size: 16px;">${turbine.type === 'Floating' ? '漂浮式' : '固定式'}</div>
        </div>
        <div style="margin-bottom: 15px;">
            <div style="color: rgba(255,255,255,0.7); font-size: 14px; margin-bottom: 5px;">坐标位置</div>
            <div style="color: #00d4ff; font-size: 14px;">(${turbine.x_km.toFixed(2)}, ${turbine.y_km.toFixed(2)}) km</div>
        </div>
    `;
    
    detailDiv.style.display = 'block';
}

// 关闭风机详情
function closeTurbineDetail() {
    document.getElementById('turbineDetail').style.display = 'none';
}

// 更新风机统计
function updateTurbineStats() {
    const total = turbinesData.length;
    const fault = turbinesData.filter(t => t.fault === 1).length;
    
    document.getElementById('totalTurbines').textContent = total;
    document.getElementById('faultTurbines').textContent = fault;
    
    // 更新机组状态统计
    const running = turbinesData.filter(t => t.status === 'running').length;
    const stopped = turbinesData.filter(t => t.status === 'stopped').length;
    const faultCount = turbinesData.filter(t => t.status === 'fault').length;
    const maintenance = turbinesData.filter(t => t.status === 'maintenance').length;
    
    document.getElementById('runningCount').textContent = running;
    document.getElementById('stoppedCount').textContent = stopped;
    document.getElementById('faultCount').textContent = faultCount;
    document.getElementById('maintenanceCount').textContent = maintenance;
}

// 更新天气信息
function updateWeatherInfo() {
    if (weatherData.length > 0) {
        const current = weatherData[0];
        document.getElementById('windSpeed').textContent = current.wind_speed.toFixed(1);
        document.getElementById('windDir').textContent = Math.floor(Math.random() * 360);
        document.getElementById('temp').textContent = (15 + Math.random() * 10).toFixed(1);
        document.getElementById('humidity').textContent = (50 + Math.random() * 30).toFixed(0);
    }
}

// 更新调度信息
function updateScheduleInfo() {
    if (!scheduleData || !scheduleData.schedule) {
        document.getElementById('vesselStatus').innerHTML = '<div style="color: rgba(255,255,255,0.5);">暂无调度任务</div>';
        return;
    }
    
    let html = '';
    scheduleData.schedule.forEach(vessel => {
        html += `
            <div style="margin-bottom: 10px; padding: 8px; background: rgba(0,100,200,0.2); border-radius: 5px;">
                <div style="color: #00d4ff; font-weight: bold; margin-bottom: 5px;">${vessel.vessel_id} (${vessel.vessel_type})</div>
                <div style="color: rgba(255,255,255,0.8); font-size: 12px;">
                    分配风机: ${vessel.n_turbines} 台<br>
                    速度: ${vessel.speed_kmh} km/h
                </div>
            </div>
        `;
    });
    
    document.getElementById('vesselStatus').innerHTML = html;
}

// 更新统计数据
function updateStats(stats) {
    if (stats) {
        document.getElementById('load').textContent = (stats.load || 12.02).toFixed(2);
        document.getElementById('avgTime').textContent = (stats.avg_time || 0).toFixed(1);
        
        // 更新发电统计
        document.getElementById('dailyGen').textContent = stats.daily_gen || 150;
        document.getElementById('monthlyGen').textContent = stats.monthly_gen || 3750;
        document.getElementById('totalGen').textContent = stats.total_gen || 380000;
        
        // 更新节能减排
        document.getElementById('coalSaving').textContent = stats.coal_saving || 1520000;
        document.getElementById('co2Reduction').textContent = stats.co2_reduction || 60800;
        document.getElementById('noxReduction').textContent = stats.nox_reduction || 38000;
    }
}

// 更新模拟统计数据
function updateMockStats() {
    const totalPower = turbinesData.reduce((sum, t) => sum + t.power_mw, 0);
    document.getElementById('output').textContent = totalPower.toFixed(2);
    
    const outputPercent = (totalPower / (turbinesData.length * 10)) * 100;
    document.getElementById('outputBar').style.width = `${outputPercent}%`;
}

// 定期刷新数据
function startDataRefresh() {
    setInterval(() => {
        loadDataFromBackend();
    }, 30000); // 每30秒刷新一次
}

// 初始化图表
function initCharts() {
    initPowerChart();
    initTrendChart();
}

// 初始化发电量趋势图
function initPowerChart() {
    const canvas = document.getElementById('powerChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width = canvas.offsetWidth;
    const height = canvas.height = canvas.offsetHeight;
    
    // 生成模拟数据
    const data = [];
    for (let i = 0; i < 24; i++) {
        data.push(80 + Math.random() * 40);
    }
    
    drawLineChart(ctx, width, height, data, '#00d4ff');
}

// 初始化月度趋势图
function initTrendChart() {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const width = canvas.width = canvas.offsetWidth;
    const height = canvas.height = canvas.offsetHeight;
    
    // 生成模拟数据
    const data = [];
    for (let i = 0; i < 6; i++) {
        data.push(100 + Math.random() * 50);
    }
    
    drawBarChart(ctx, width, height, data, '#00ff88');
}

// 绘制折线图
function drawLineChart(ctx, width, height, data, color) {
    ctx.clearRect(0, 0, width, height);
    
    const padding = 30;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    const maxValue = Math.max(...data);
    const minValue = Math.min(...data);
    const range = maxValue - minValue;
    
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    data.forEach((value, index) => {
        const x = padding + (chartWidth / (data.length - 1)) * index;
        const y = padding + chartHeight - ((value - minValue) / range) * chartHeight;
        
        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    
    ctx.stroke();
    
    // 绘制点
    ctx.fillStyle = color;
    data.forEach((value, index) => {
        const x = padding + (chartWidth / (data.length - 1)) * index;
        const y = padding + chartHeight - ((value - minValue) / range) * chartHeight;
        
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
    });
}

// 绘制柱状图
function drawBarChart(ctx, width, height, data, color) {
    ctx.clearRect(0, 0, width, height);
    
    const padding = 20;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    
    const maxValue = Math.max(...data);
    const barWidth = chartWidth / data.length * 0.6;
    const gap = chartWidth / data.length * 0.4;
    
    ctx.fillStyle = color;
    
    data.forEach((value, index) => {
        const x = padding + (chartWidth / data.length) * index + gap / 2;
        const barHeight = (value / maxValue) * chartHeight;
        const y = padding + chartHeight - barHeight;
        
        ctx.fillRect(x, y, barWidth, barHeight);
    });
}

// 暴露全局函数
window.closeTurbineDetail = closeTurbineDetail;


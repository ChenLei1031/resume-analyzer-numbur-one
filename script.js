class ResumeAnalyzer {
    constructor() {
        // 根据环境自动选择 API 地址
        this.apiBaseUrl = this.getApiBaseUrl();
        this.resumeData = null;
        this.currentResumeData = null;
        this.initEventListeners();
    }

    getApiBaseUrl() {
        // 判断当前环境
        const hostname = window.location.hostname;
        
        // 本地开发环境
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            return 'http://localhost:8000';
        }
        // GitHub Pages 环境
        else if (hostname.includes('github.io')) {
            // 这里需要替换为你的实际后端部署地址
            // 暂时先用本地地址，等后端部署后再修改
            return 'http://localhost:8000';
        }
        // 其他环境（备用）
        else {
            return 'http://localhost:8000'; // 先用本地地址
        }
    }

    initEventListeners() {
        const uploadArea = document.getElementById('uploadArea');
        const resumeFile = document.getElementById('resumeFile');
        const analyzeBtn = document.getElementById('analyzeBtn');
        const jobDescription = document.getElementById('jobDescription');

        // 文件上传处理
        uploadArea.addEventListener('click', () => resumeFile.click());
        uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        uploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        uploadArea.addEventListener('drop', (e) => this.handleFileDrop(e));
        resumeFile.addEventListener('change', (e) => this.handleFileSelect(e));

        // 分析按钮
        analyzeBtn.addEventListener('click', () => this.analyzeResume());

        // 岗位描述变化时启用分析按钮
        jobDescription.addEventListener('input', () => this.toggleAnalyzeButton());
    }

    handleDragOver(e) {
        e.preventDefault();
        e.currentTarget.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.preventDefault();
        e.currentTarget.classList.remove('dragover');
    }

    handleFileDrop(e) {
        e.preventDefault();
        e.currentTarget.classList.remove('dragover');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            this.processFile(files[0]);
        }
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.processFile(file);
        }
    }

    processFile(file) {
        // 验证文件类型
        if (file.type !== 'application/pdf') {
            this.showMessage('请选择PDF文件', 'error');
            return;
        }

        // 验证文件大小 (10MB)
        if (file.size > 10 * 1024 * 1024) {
            this.showMessage('文件大小不能超过10MB', 'error');
            return;
        }

        const reader = new FileReader();
        
        reader.onload = (e) => {
            this.resumeData = e.target.result;
            
            // 显示文件信息
            document.getElementById('fileInfo').style.display = 'block';
            document.getElementById('fileName').textContent = file.name;
            document.getElementById('fileSize').textContent = (file.size / 1024 / 1024).toFixed(2);
            
            // 更新上传区域显示
            document.getElementById('uploadArea').innerHTML = `
                <div style="text-align: center; color: #48bb78;">
                    <span style="font-size: 2rem;">✅</span>
                    <p>文件已选择</p >
                    <small>${file.name}</small>
                </div>
            `;
            
            this.toggleAnalyzeButton();
            this.showMessage('文件上传成功！现在请输入岗位描述并点击分析按钮。', 'success');
        };
        
        reader.onerror = () => {
            this.showMessage('文件读取失败', 'error');
        };
        
        reader.readAsDataURL(file);
    }

    toggleAnalyzeButton() {
        const analyzeBtn = document.getElementById('analyzeBtn');
        const jobDescription = document.getElementById('jobDescription').value.trim();
        
        analyzeBtn.disabled = !(this.resumeData && jobDescription);
    }

    async analyzeResume() {
        const analyzeBtn = document.getElementById('analyzeBtn');
        const jobDescription = document.getElementById('jobDescription').value.trim();

        if (!this.resumeData || !jobDescription) {
            this.showMessage('请上传简历并输入岗位描述', 'error');
            return;
        }

        // 显示加载状态
        this.showLoading(true);
        analyzeBtn.disabled = true;

        try {
            // 第一步：解析简历
            const resumeData = await this.parseResume(this.resumeData);
            this.currentResumeData = resumeData;

            // 第二步：计算匹配度
            const matchResult = await this.calculateMatch(resumeData, jobDescription);

            // 显示结果
            this.displayResults(resumeData, matchResult);
            this.showMessage('分析完成！', 'success');

        } catch (error) {
            console.error('分析失败:', error);
            this.showMessage('分析失败: ' + error.message, 'error');
        } finally {
            // 恢复按钮状态
            this.showLoading(false);
            analyzeBtn.disabled = false;
        }
    }

    async parseResume(pdfData) {
        console.log('开始解析简历...');
        const response = await fetch(`${this.apiBaseUrl}/analyze`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                pdf_data: pdfData
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '简历解析失败');
        }
        const result = await response.json();
        console.log('简历解析成功:', result);
        return result;
    }

    async calculateMatch(resumeData, jobDescription) {
        console.log('开始计算匹配度...');
        const response = await fetch(`${this.apiBaseUrl}/match`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                resume_data: resumeData,
                job_description: jobDescription
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || '匹配计算失败');
        }

        const result = await response.json();
        console.log('匹配度计算成功:', result);
        return result;
    }

    displayResults(resumeData, matchResult) {
        // 显示结果区域
        document.getElementById('resultsSection').style.display = 'block';

        // 更新匹配度
        document.getElementById('matchScore').textContent = matchResult.match_score;
        document.getElementById('matchAnalysis').textContent = matchResult.analysis;

        // 更新基本信息
        this.displayBasicInfo(resumeData.basic_info);

        // 更新技能列表
        this.displaySkills(resumeData.skills, 'skillsList');

        // 更新匹配技能
        this.displaySkills(matchResult.skill_match, 'matchedSkills', true);

        // 更新工作经历
        this.displayWorkExperience(resumeData.work_experience);

        // 滚动到结果区域
        document.getElementById('resultsSection').scrollIntoView({ 
            behavior: 'smooth',
            block: 'start'
        });
    }

    displayBasicInfo(basicInfo) {
        const basicInfoDiv = document.getElementById('basicInfo');
        
        if (!basicInfo || Object.keys(basicInfo).length === 0) {
            basicInfoDiv.innerHTML = '<p style="color: #718096; text-align: center;">未检测到基本信息</p >';
            return;
        }

        let html = '<div class="info-grid">';
        if (basicInfo.name) {
            html += `<p><strong>👤 姓名:</strong> ${this.escapeHtml(basicInfo.name)}</p >`;
        }
        if (basicInfo.phone) {
            html += `<p><strong>📞 电话:</strong> ${this.escapeHtml(basicInfo.phone)}</p >`;
        }
        if (basicInfo.email) {
            html += `<p><strong>📧 邮箱:</strong> ${this.escapeHtml(basicInfo.email)}</p >`;
        }
        
        if (html === '<div class="info-grid">') {
            html = '<p style="color: #718096; text-align: center;">未检测到基本信息</p >';
        } else {
            html += '</div>';
        }

        basicInfoDiv.innerHTML = html;
    }

    displaySkills(skills, containerId, isMatched = false) {
        const container = document.getElementById(containerId);
        
        if (!skills || skills.length === 0) {
            container.innerHTML = '<p style="color: #718096; text-align: center;">未检测到相关技能</p >';
            return;
        }

        container.innerHTML = skills.map(skill => 
            `<span class="skill-tag ${isMatched ? 'matched-skill' : ''}">${this.escapeHtml(skill)}</span>`
        ).join('');
    }

    displayWorkExperience(experience) {
        const container = document.getElementById('workExperience');
        
        if (!experience || experience.length === 0) {
            container.innerHTML = '<p style="color: #718096; text-align: center;">未检测到工作经历</p >';
            return;
        }

        container.innerHTML = experience.map((exp, index) => `
            <div class="experience-item">
                <p><strong>🏢 ${this.escapeHtml(exp.company || '未知公司')}</strong></p >
                ${exp.position ? `<p>💼 职位: ${this.escapeHtml(exp.position)}</p >` : ''}
                ${exp.duration ? `<p>📅 时间: ${this.escapeHtml(exp.duration)}</p >` : ''}
            </div>
        `).join('');
    }

    showLoading(show) {
        const loadingElement = document.getElementById('loading');
        if (show) {
            loadingElement.style.display = 'flex';
        } else {
            loadingElement.style.display = 'none';
        }
    }

    showMessage(message, type = 'info') {
        // 移除现有消息
        const existingMessage = document.querySelector('.message');
        if (existingMessage) {
            existingMessage.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.textContent = message;

        // 插入到容器开头
        const container = document.querySelector('.container');
        container.insertBefore(messageDiv, container.firstChild);

        // 3秒后自动移除
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 5000);
    }

    escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
}

// 页面加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 AI智能简历分析系统前端已加载');
    new ResumeAnalyzer();
});

// 添加全局错误处理
window.addEventListener('error', (event) => {
    console.error('全局错误:', event.error);
});
/**
 * QualiTube - Core Application Logic
 * Gerencia o fluxo de trabalho do pesquisador, o estado volátil e a orquestração stateless.
 */

// Configuração do Backend - Ajustado para o Hugging Face Spaces / Localhost dinâmico
const BACKEND_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:8000'
    : 'https://fmenegottobr-qualitube-api.hf.space';

// Estado global da aplicação (em memória do JavaScript)
const AppState = {
    sessionQuotaSpent: 0,
    searchResults: [],
    searchNextPageToken: null,
    currentSearchQuery: '',
    selectedVideos: new Map(), // videoId -> videoData (detalhes obtidos no Passo 1 ou Passo 2)
    extractedComments: [],     // Comentários acumulados na extração atual
    isExtracting: false,
    pauseRequested: false,
    
    // Lógica de ordenação da tabela
    sortColumn: null,          // Coluna atual ('title', 'channel_title', 'published_at')
    sortDirection: 'asc',      // Direção ('asc', 'desc')
    
    // Controle do Safe Resume (estado da fila de extração)
    extractionQueue: [],       // Lista de IDs dos vídeos a extrair
    currentQueueIndex: 0,      // Índice do vídeo atual na fila
    nextCommentPageToken: null,// Próximo token de página de comentários do vídeo atual
    commentsCollectedForCurrentVideo: 0,

    // Controle de vídeos do canal
    channelVideos: [],
    allChannelVideos: [],
    isExtractingChannelVideos: false,
    currentChannelId: '',
    currentChannelPublishedAt: '',
    currentChannelUploadsPlaylistId: '',
    currentChannelVideoCount: 0,
    channelVideosCurrentPage: 1,
    channelVideosPageSize: 50,

    // Controle de extração de comentários do canal
    channelExtractedComments: [],
    isExtractingChannelComments: false,
    pauseChannelCommentsRequested: false,
    channelCommentsQueue: [],
    currentChannelCommentsQueueIndex: 0,
    channelCommentsNextPageToken: null,
    channelCommentsCollectedForCurrentVideo: 0,

    // Controle de canais em lote
    batchChannelsResults: [],
    batchChannelsVideos: [],
    isProcessingBatchChannels: false,
    pauseBatchChannelsRequested: false,

    // Controle de comentários de vídeos em lote (por URL)
    batchVideosDetails: new Map(),
    batchExtractedComments: [],
    isExtractingBatchComments: false,
    pauseBatchCommentsRequested: false,
    batchCommentsQueue: [],
    currentBatchCommentsQueueIndex: 0,
    batchCommentsNextPageToken: null,
    batchCommentsCollectedForCurrentVideo: 0,
    batchCommentsQueueSignature: '',

    pendingComplianceCallback: null,
    language: 'pt'
};

// Elementos do DOM
const DOM = {
    btnToggleLang: document.getElementById('btn-toggle-lang'),
    sessionQuotaValue: document.getElementById('session-quota-value'),
    dailyQuotaEstimate: document.getElementById('daily-quota-estimate'),
    quotaProgressFill: document.getElementById('quota-progress-fill'),
    quotaWarning: document.getElementById('quota-warning'),
    btnExportSession: document.getElementById('btn-export-session'),
    sessionFileUpload: document.getElementById('session-file-upload'),
    
    searchForm: document.getElementById('search-form'),
    searchQuery: document.getElementById('search-query'),
    filterChannel: document.getElementById('filter-channel'),
    filterPublishedAfter: document.getElementById('filter-published-after'),
    filterPublishedBefore: document.getElementById('filter-published-before'),
    btnSearch: document.getElementById('btn-search'),
    
    searchResultsWrapper: document.getElementById('search-results-wrapper'),
    searchResultsTbody: document.getElementById('search-results-tbody'),
    searchResultsCount: document.getElementById('search-results-count'),
    btnSearchNextPage: document.getElementById('btn-search-next-page'),
    btnSelectAllVideos: document.getElementById('btn-select-all-videos'),
    btnDeselectAllVideos: document.getElementById('btn-deselect-all-videos'),
    
    selectedVideosCount: document.getElementById('selected-videos-count'),
    estimatedQuotaCost: document.getElementById('estimated-quota-cost'),
    estimatedCostBreakdown: document.getElementById('estimated-cost-breakdown'),
    maxCommentsPerVideo: document.getElementById('max-comments-per-video'),
    btnStartExtraction: document.getElementById('btn-start-extraction'),
    btnPauseExtraction: document.getElementById('btn-pause-extraction'),
    
    extractionProgressWrapper: document.getElementById('extraction-progress-wrapper'),
    extractionStatusText: document.getElementById('extraction-status-text'),
    extractionProgressPercentage: document.getElementById('extraction-progress-percentage'),
    extractionProgressFill: document.getElementById('extraction-progress-fill'),
    extractionLogConsole: document.getElementById('extraction-log-console'),
    
    moduleExport: document.getElementById('module-export'),
    extractionResultsSummary: document.getElementById('extraction-results-summary'),
    btnExportGexf: document.getElementById('btn-export-gexf'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    thTitle: document.getElementById('th-title'),
    thChannel: document.getElementById('th-channel'),
    thViews: document.getElementById('th-views'),
    thPublished: document.getElementById('th-published'),
    
    // Módulo de Canais
    channelSearchForm: document.getElementById('channel-search-form'),
    channelQuery: document.getElementById('channel-query'),
    btnSearchChannel: document.getElementById('btn-search-channel'),
    channelResultWrapper: document.getElementById('channel-result-wrapper'),
    channelVideosExtractionPanel: document.getElementById('channel-videos-extraction-panel'),
    channelAvatar: document.getElementById('channel-avatar'),
    channelTitleDisplay: document.getElementById('channel-title-display'),
    tagChannelHandle: document.getElementById('tag-channel-handle'),
    tagChannelId: document.getElementById('tag-channel-id'),
    tagChannelCountry: document.getElementById('tag-channel-country'),
    tagChannelCreated: document.getElementById('tag-channel-created'),
    channelDescription: document.getElementById('channel-description'),
    channelMetricSubscribers: document.getElementById('channel-metric-subscribers'),
    channelMetricVideos: document.getElementById('channel-metric-videos'),
    channelMetricViews: document.getElementById('channel-metric-views'),

    // Extração de vídeos do canal
    channelVideosScope: document.getElementById('channel-videos-scope'),
    channelVideosDatesWrapper: document.getElementById('channel-videos-dates-wrapper'),
    channelVideosSearchMethod: document.getElementById('channel-videos-search-method'),
    channelVideosDateRangesList: document.getElementById('channel-videos-date-ranges-list'),
    btnAddChannelVideosDateRange: document.getElementById('btn-add-channel-videos-date-range'),
    channelVideosTruncationWarning: document.getElementById('channel-videos-truncation-warning'),
    channelVideosTruncationWarningText: document.getElementById('channel-videos-truncation-warning-text'),
    channelVideosAuditSummary: document.getElementById('channel-videos-audit-summary'),
    channelVideosPagination: document.getElementById('channel-videos-pagination'),
    channelVideosPaginationInfo: document.getElementById('channel-videos-pagination-info'),
    channelVideosPageIndicator: document.getElementById('channel-videos-page-indicator'),
    btnChannelVideosPrev: document.getElementById('btn-channel-videos-prev'),
    btnChannelVideosNext: document.getElementById('btn-channel-videos-next'),
    channelVideosEstimatedCost: document.getElementById('channel-videos-estimated-cost'),
    channelVideosCostBreakdown: document.getElementById('channel-videos-cost-breakdown'),
    btnStartChannelVideosExtraction: document.getElementById('btn-start-channel-videos-extraction'),
    channelVideosProgressWrapper: document.getElementById('channel-videos-progress-wrapper'),
    channelVideosStatusText: document.getElementById('channel-videos-status-text'),
    channelVideosProgressPercentage: document.getElementById('channel-videos-progress-percentage'),
    channelVideosProgressFill: document.getElementById('channel-videos-progress-fill'),
    channelVideosResultsWrapper: document.getElementById('channel-videos-results-wrapper'),
    channelVideosCountTitle: document.getElementById('channel-videos-count-title'),
    btnExportChannelVideosCsv: document.getElementById('btn-export-channel-videos-csv'),
    channelVideosTbody: document.getElementById('channel-videos-tbody'),

    // Extração de comentários do canal
    channelCommentsExtractionPanel: document.getElementById('channel-comments-extraction-panel'),
    channelCommentsScope: document.getElementById('channel-comments-scope'),
    channelCommentsLimit: document.getElementById('channel-comments-limit'),
    channelCommentsDatesWrapper: document.getElementById('channel-comments-dates-wrapper'),
    channelCommentsDateStart: document.getElementById('channel-comments-date-start'),
    channelCommentsDateEnd: document.getElementById('channel-comments-date-end'),
    channelCommentsEstimatedCost: document.getElementById('channel-comments-estimated-cost'),
    channelCommentsCostBreakdown: document.getElementById('channel-comments-cost-breakdown'),
    btnStartChannelCommentsExtraction: document.getElementById('btn-start-channel-comments-extraction'),
    btnPauseChannelCommentsExtraction: document.getElementById('btn-pause-channel-comments-extraction'),
    channelCommentsProgressWrapper: document.getElementById('channel-comments-progress-wrapper'),
    channelCommentsStatusText: document.getElementById('channel-comments-status-text'),
    channelCommentsProgressPercentage: document.getElementById('channel-comments-progress-percentage'),
    channelCommentsProgressFill: document.getElementById('channel-comments-progress-fill'),
    channelCommentsLogConsole: document.getElementById('channel-comments-log-console'),
    channelCommentsExportWrapper: document.getElementById('channel-comments-export-wrapper'),
    channelCommentsCountTitle: document.getElementById('channel-comments-count-title'),
    btnExportChannelCommentsCsv: document.getElementById('btn-export-channel-comments-csv'),
    btnExportChannelCommentsGexf: document.getElementById('btn-export-channel-comments-gexf'),

    // Módulo de Canais em Lote
    batchChannelsInput: document.getElementById('batch-channels-input'),
    btnBatchChannelsMetadata: document.getElementById('btn-batch-channels-metadata'),
    btnBatchChannelsVideos: document.getElementById('btn-batch-channels-videos'),
    batchChannelsProgressWrapper: document.getElementById('batch-channels-progress-wrapper'),
    batchChannelsStatusText: document.getElementById('batch-channels-status-text'),
    batchChannelsProgressPercentage: document.getElementById('batch-channels-progress-percentage'),
    batchChannelsProgressFill: document.getElementById('batch-channels-progress-fill'),
    batchChannelsLogConsole: document.getElementById('batch-channels-log-console'),
    btnBatchChannelsPause: document.getElementById('btn-batch-channels-pause'),
    batchChannelsMetadataResults: document.getElementById('batch-channels-metadata-results'),
    batchChannelsMetadataTitle: document.getElementById('batch-channels-metadata-title'),
    btnExportBatchChannelsMetadataCsv: document.getElementById('btn-export-batch-channels-metadata-csv'),
    batchChannelsMetadataTbody: document.getElementById('batch-channels-metadata-tbody'),
    batchChannelsVideosResults: document.getElementById('batch-channels-videos-results'),
    batchChannelsVideosTitle: document.getElementById('batch-channels-videos-title'),
    btnExportBatchChannelsVideosCsv: document.getElementById('btn-export-batch-channels-videos-csv'),
    batchChannelsVideosTbody: document.getElementById('batch-channels-videos-tbody'),

    // Módulo de Comentários em Lote (por URL de Vídeos)
    batchCommentsUrlsInput: document.getElementById('batch-comments-urls-input'),
    batchCommentsVideosCount: document.getElementById('batch-comments-videos-count'),
    batchCommentsEstimatedCost: document.getElementById('batch-comments-estimated-cost'),
    batchCommentsCostBreakdown: document.getElementById('batch-comments-cost-breakdown'),
    batchCommentsLimit: document.getElementById('batch-comments-limit'),
    btnStartBatchComments: document.getElementById('btn-start-batch-comments'),
    btnPauseBatchComments: document.getElementById('btn-pause-batch-comments'),
    batchCommentsProgressWrapper: document.getElementById('batch-comments-progress-wrapper'),
    batchCommentsStatusText: document.getElementById('batch-comments-status-text'),
    batchCommentsProgressPercentage: document.getElementById('batch-comments-progress-percentage'),
    batchCommentsProgressFill: document.getElementById('batch-comments-progress-fill'),
    batchCommentsLogConsole: document.getElementById('batch-comments-log-console'),
    batchCommentsExportWrapper: document.getElementById('batch-comments-export-wrapper'),
    batchCommentsResultsSummary: document.getElementById('batch-comments-results-summary'),
    btnExportBatchCommentsGexf: document.getElementById('btn-export-batch-comments-gexf'),
    btnExportBatchCommentsCsv: document.getElementById('btn-export-batch-comments-csv'),

    // Guia do Pesquisador (Modal)
    linkResearcherGuide: document.getElementById('link-researcher-guide'),
    researcherModal: document.getElementById('researcher-modal'),
    btnCloseResearcherModal: document.getElementById('btn-close-researcher-modal'),
    btnCloseResearcherModalFooter: document.getElementById('btn-close-researcher-modal-footer'),
    btnCopyPrompt: document.getElementById('btn-copy-prompt'),

    // Compliance Modal
    complianceModal: document.getElementById('compliance-modal'),
    btnComplianceAgree: document.getElementById('btn-compliance-agree'),
    btnComplianceCancel: document.getElementById('btn-compliance-cancel')
};

// Inicialização e Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateQuotaUI();
});

function setupEventListeners() {
    // Busca de Vídeos
    DOM.searchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        performSearch(false);
    });

    DOM.btnSearchNextPage.addEventListener('click', () => {
        performSearch(true);
    });

    // Seleção de Vídeos
    DOM.btnSelectAllVideos.addEventListener('click', () => toggleAllSearchResults(true));
    DOM.btnDeselectAllVideos.addEventListener('click', () => toggleAllSearchResults(false));

    // Configuração de extração
    DOM.maxCommentsPerVideo.addEventListener('change', calculateEstimatedCost);

    // Controle de Extração
    DOM.btnStartExtraction.addEventListener('click', requestComplianceAndExtract);
    DOM.btnPauseExtraction.addEventListener('click', pauseExtractionWorkflow);

    // Exportações de Resultados
    DOM.btnExportCsv.addEventListener('click', () => {
        ExportUtils.downloadCommentsCSV(AppState.extractedComments, `qualitube_comentarios_${Date.now()}.csv`);
    });
    DOM.btnExportGexf.addEventListener('click', () => {
        const videosList = Array.from(AppState.selectedVideos.values());
        ExportUtils.downloadNetworkGEXF(AppState.extractedComments, videosList, `qualitube_rede_${Date.now()}.gexf`);
    });

    // Ordenação da Tabela por clique no cabeçalho
    DOM.thTitle.addEventListener('click', () => sortSearchResults('title'));
    DOM.thChannel.addEventListener('click', () => sortSearchResults('channel_title'));
    DOM.thViews.addEventListener('click', () => sortSearchResults('view_count'));
    DOM.thPublished.addEventListener('click', () => sortSearchResults('published_at'));

    // Exportação e Importação de Sessão (Safe Resume)
    if (DOM.btnExportSession) {
        DOM.btnExportSession.addEventListener('click', exportSessionState);
    }
    if (DOM.sessionFileUpload) {
        DOM.sessionFileUpload.addEventListener('change', importSessionState);
    }

    // Navegação entre módulos (Tabs)
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetModule = e.currentTarget.dataset.module;
            switchModule(targetModule);
        });
    });

    // Módulo de busca/análise de canal
    DOM.channelSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        performChannelAnalysis();
    });

    // Cópia do ID do canal
    DOM.tagChannelId.addEventListener('click', () => {
        const id = DOM.tagChannelId.textContent.trim();
        navigator.clipboard.writeText(id).then(() => {
            alert('ID do Canal copiado para a área de transferência!');
        }).catch(err => {
            console.error('Falha ao copiar ID:', err);
        });
    });

    // Extração de vídeos do canal
    if (DOM.channelVideosScope) {
        DOM.channelVideosScope.addEventListener('change', handleChannelVideosScopeChange);
    }
    if (DOM.channelVideosSearchMethod) {
        DOM.channelVideosSearchMethod.addEventListener('change', updateChannelVideosScopeUI);
    }
    if (DOM.channelVideosDateRangesList) {
        resetChannelVideosDateRanges();
        DOM.channelVideosDateRangesList.addEventListener('change', updateChannelVideosScopeUI);
        DOM.channelVideosDateRangesList.addEventListener('click', (e) => {
            const removeBtn = e.target.closest('.btn-remove-date-range');
            if (!removeBtn) return;
            const rows = DOM.channelVideosDateRangesList.querySelectorAll('.date-range-row');
            if (rows.length <= 1) return;
            const row = removeBtn.closest('.date-range-row');
            if (row) {
                row.remove();
                syncChannelVideosDateRangeControls();
                updateChannelVideosScopeUI();
            }
        });
    }
    if (DOM.btnAddChannelVideosDateRange) {
        DOM.btnAddChannelVideosDateRange.addEventListener('click', () => {
            addChannelVideosDateRangeRow();
            updateChannelVideosScopeUI();
        });
    }
    if (DOM.btnChannelVideosPrev) {
        DOM.btnChannelVideosPrev.addEventListener('click', () => {
            renderChannelVideosPage(AppState.channelVideosCurrentPage - 1);
        });
    }
    if (DOM.btnChannelVideosNext) {
        DOM.btnChannelVideosNext.addEventListener('click', () => {
            renderChannelVideosPage(AppState.channelVideosCurrentPage + 1);
        });
    }
    if (DOM.channelVideosTruncationWarning) {
        DOM.channelVideosTruncationWarning.addEventListener('click', (e) => {
            const switchBtn = e.target.closest('.btn-switch-historical');
            if (!switchBtn) return;
            if (DOM.channelVideosSearchMethod) {
                DOM.channelVideosSearchMethod.value = 'historical_search';
                updateChannelVideosScopeUI();
            }
            if (DOM.channelVideosDatesWrapper) {
                DOM.channelVideosDatesWrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    }
    DOM.btnStartChannelVideosExtraction.addEventListener('click', startChannelVideosExtractionWorkflow);
    DOM.btnExportChannelVideosCsv.addEventListener('click', exportChannelVideosCSV);

    // Extração de comentários do canal
    DOM.channelCommentsScope.addEventListener('change', handleChannelCommentsScopeChange);
    DOM.channelCommentsLimit.addEventListener('change', calculateChannelCommentsEstimatedCost);
    DOM.channelCommentsDateStart.addEventListener('change', calculateChannelCommentsEstimatedCost);
    DOM.channelCommentsDateEnd.addEventListener('change', calculateChannelCommentsEstimatedCost);
    DOM.btnStartChannelCommentsExtraction.addEventListener('click', startChannelCommentsExtractionWorkflow);
    DOM.btnPauseChannelCommentsExtraction.addEventListener('click', pauseChannelCommentsExtractionWorkflow);
    DOM.btnExportChannelCommentsCsv.addEventListener('click', exportChannelCommentsCSV);
    DOM.btnExportChannelCommentsGexf.addEventListener('click', exportChannelCommentsGEXF);

    // Eventos do Módulo de Canais em Lote
    DOM.btnBatchChannelsMetadata.addEventListener('click', performBatchChannelsMetadata);
    DOM.btnBatchChannelsVideos.addEventListener('click', performBatchChannelsVideos);
    DOM.btnBatchChannelsPause.addEventListener('click', pauseBatchChannelsWorkflow);
    DOM.btnExportBatchChannelsMetadataCsv.addEventListener('click', exportBatchChannelsMetadataCSV);
    DOM.btnExportBatchChannelsVideosCsv.addEventListener('click', exportBatchChannelsVideosCSV);

    // Eventos do Módulo de Comentários em Lote (por URL de Vídeos)
    if (DOM.batchCommentsUrlsInput) {
        DOM.batchCommentsUrlsInput.addEventListener('input', updateBatchCommentsSummary);
    }
    if (DOM.batchCommentsLimit) {
        DOM.batchCommentsLimit.addEventListener('change', updateBatchCommentsSummary);
    }
    if (DOM.btnStartBatchComments) {
        DOM.btnStartBatchComments.addEventListener('click', () => requestComplianceAndRun(startBatchCommentsExtractionWorkflow));
    }
    if (DOM.btnPauseBatchComments) {
        DOM.btnPauseBatchComments.addEventListener('click', pauseBatchCommentsExtractionWorkflow);
    }
    if (DOM.btnExportBatchCommentsCsv) {
        DOM.btnExportBatchCommentsCsv.addEventListener('click', exportBatchCommentsCSV);
    }
    if (DOM.btnExportBatchCommentsGexf) {
        DOM.btnExportBatchCommentsGexf.addEventListener('click', exportBatchCommentsGEXF);
    }

    // Eventos do Guia do Pesquisador (Modal)
    if (DOM.linkResearcherGuide) {
        DOM.linkResearcherGuide.addEventListener('click', openResearcherModal);
    }
    if (DOM.btnCloseResearcherModal) {
        DOM.btnCloseResearcherModal.addEventListener('click', closeResearcherModal);
    }
    if (DOM.btnCloseResearcherModalFooter) {
        DOM.btnCloseResearcherModalFooter.addEventListener('click', closeResearcherModal);
    }
    if (DOM.researcherModal) {
        DOM.researcherModal.addEventListener('click', (e) => {
            if (e.target === DOM.researcherModal) {
                closeResearcherModal();
            }
        });
    }

    // Eventos do Modal de Compliance
    if (DOM.btnComplianceAgree) {
        DOM.btnComplianceAgree.addEventListener('click', handleComplianceAgree);
    }
    if (DOM.btnComplianceCancel) {
        DOM.btnComplianceCancel.addEventListener('click', closeComplianceModal);
    }
    if (DOM.complianceModal) {
        DOM.complianceModal.addEventListener('click', (e) => {
            if (e.target === DOM.complianceModal) {
                closeComplianceModal();
            }
        });
    }
    document.addEventListener('keydown', handleComplianceModalKeyDown);

    // Toggle do Accordion
    document.querySelectorAll('.accordion-header').forEach(header => {
        header.addEventListener('click', () => {
            const item = header.parentElement;
            const isActive = item.classList.contains('active');
            
            // Fecha todos os outros itens
            document.querySelectorAll('.accordion-item').forEach(i => {
                i.classList.remove('active');
            });
            
            // Se não estava ativo, abre o clicado
            if (!isActive) {
                item.classList.add('active');
            }
        });
    });

    // Copiar Prompt do Passo V
    if (DOM.btnCopyPrompt) {
        DOM.btnCopyPrompt.addEventListener('click', () => {
            const promptTextElement = document.getElementById('prompt-text');
            if (promptTextElement) {
                const promptText = promptTextElement.textContent.trim();
                navigator.clipboard.writeText(promptText).then(() => {
                    const originalHTML = DOM.btnCopyPrompt.innerHTML;
                    DOM.btnCopyPrompt.innerHTML = '<i class="fa-solid fa-check"></i> Copiado!';
                    DOM.btnCopyPrompt.classList.remove('btn-secondary');
                    DOM.btnCopyPrompt.classList.add('btn-primary');
                    
                    setTimeout(() => {
                        DOM.btnCopyPrompt.innerHTML = originalHTML;
                        DOM.btnCopyPrompt.classList.remove('btn-primary');
                        DOM.btnCopyPrompt.classList.add('btn-secondary');
                    }, 2000);
                }).catch(err => {
                    console.error('Erro ao copiar prompt:', err);
                    alert('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.');
                });
            }
        });
    }

    // Alternar Idioma (Language Toggle)
    if (DOM.btnToggleLang) {
        DOM.btnToggleLang.addEventListener('click', () => {
            const nextLang = AppState.language === 'pt' ? 'en' : 'pt';
            setLanguage(nextLang);
        });
    }
}

// Função de Tradução Dinâmica
function setLanguage(lang) {
    AppState.language = lang;
    
    // Atualizar texto do botão do seletor
    const langBtnText = document.getElementById('lang-btn-text');
    if (langBtnText) {
        langBtnText.textContent = lang === 'pt' ? 'English' : 'Português';
    }
    
    // Traduzir textos simples (preservando ícones <i>)
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (typeof translations !== 'undefined' && translations[lang] && translations[lang][key] !== undefined) {
            const translation = translations[lang][key];
            const icon = el.querySelector('i');
            if (icon) {
                const iconHTML = icon.outerHTML;
                el.innerHTML = iconHTML + ' ' + translation;
            } else {
                el.innerHTML = translation;
            }
        }
    });

    // Traduzir placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (typeof translations !== 'undefined' && translations[lang] && translations[lang][key] !== undefined) {
            el.placeholder = translations[lang][key];
        }
    });

    // Traduzir títulos/tooltips
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        if (typeof translations !== 'undefined' && translations[lang] && translations[lang][key] !== undefined) {
            el.title = translations[lang][key];
        }
    });

    if (typeof syncChannelVideosDateRangeControls === 'function') {
        syncChannelVideosDateRangeControls();
    }
    if (typeof updateChannelVideosScopeUI === 'function') {
        updateChannelVideosScopeUI();
    }
    if (typeof updateChannelCreatedTag === 'function' && AppState.currentChannelId) {
        updateChannelCreatedTag();
    }
    if (typeof renderChannelVideosPage === 'function' && AppState.channelVideos.length > 0) {
        renderChannelVideosPage(AppState.channelVideosCurrentPage);
    }
}

// Funções de Controle do Modal do Pesquisador
function openResearcherModal(e) {
    if (e) e.preventDefault();
    if (DOM.researcherModal) {
        DOM.researcherModal.style.display = 'flex';
        // Adiciona a classe active no próximo tick para acionar a transição
        setTimeout(() => {
            DOM.researcherModal.classList.add('active');
        }, 10);
        
        // Garante que o primeiro item do accordion comece aberto (Passo I)
        const accordionItems = document.querySelectorAll('.accordion-item');
        if (accordionItems.length > 0) {
            accordionItems.forEach(i => i.classList.remove('active'));
            accordionItems[0].classList.add('active');
        }
    }
}

function closeResearcherModal() {
    if (DOM.researcherModal) {
        DOM.researcherModal.classList.remove('active');
        // Oculta completamente após o término da transição de opacidade
        setTimeout(() => {
            DOM.researcherModal.style.display = 'none';
        }, 300);
    }
}

// Funções de Controle do Modal de Compliance
function requestComplianceAndRun(callback) {
    const accepted = sessionStorage.getItem('qualitube_compliance_accepted');
    if (accepted === 'true') {
        callback();
    } else {
        AppState.pendingComplianceCallback = callback;
        openComplianceModal();
    }
}

function requestComplianceAndExtract() {
    requestComplianceAndRun(startExtractionWorkflow);
}

function openComplianceModal() {
    if (DOM.complianceModal) {
        // Sincroniza o idioma do modal
        setLanguage(AppState.language);
        
        DOM.complianceModal.style.display = 'flex';
        setTimeout(() => {
            DOM.complianceModal.classList.add('active');
            if (DOM.btnComplianceCancel) {
                DOM.btnComplianceCancel.focus();
            }
        }, 10);
    }
}

function closeComplianceModal() {
    if (DOM.complianceModal) {
        DOM.complianceModal.classList.remove('active');
        setTimeout(() => {
            DOM.complianceModal.style.display = 'none';
        }, 300);
    }
}

function handleComplianceAgree() {
    sessionStorage.setItem('qualitube_compliance_accepted', 'true');
    closeComplianceModal();
    const cb = AppState.pendingComplianceCallback || startExtractionWorkflow;
    AppState.pendingComplianceCallback = null;
    cb();
}

function handleComplianceModalKeyDown(e) {
    if (!DOM.complianceModal || !DOM.complianceModal.classList.contains('active')) return;

    if (e.key === 'Escape') {
        closeComplianceModal();
        return;
    }

    if (e.key === 'Tab') {
        const focusableElements = DOM.complianceModal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusableElements.length === 0) return;
        
        const firstFocusable = focusableElements[0];
        const lastFocusable = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
            if (document.activeElement === firstFocusable) {
                lastFocusable.focus();
                e.preventDefault();
            }
        } else {
            if (document.activeElement === lastFocusable) {
                firstFocusable.focus();
                e.preventDefault();
            }
        }
    }
}

// Logs na tela de console
function logConsole(message, type = 'info') {
    const time = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span style="color: var(--text-muted)">[${time}]</span> ${message}`;
    DOM.extractionLogConsole.appendChild(entry);
    DOM.extractionLogConsole.scrollTop = DOM.extractionLogConsole.scrollHeight;
}

// Atualizar UI de cota
function updateQuotaUI() {
    if (DOM.sessionQuotaValue) {
        DOM.sessionQuotaValue.textContent = AppState.sessionQuotaSpent.toLocaleString();
    }
    if (DOM.dailyQuotaEstimate) {
        DOM.dailyQuotaEstimate.textContent = `${AppState.sessionQuotaSpent.toLocaleString()} / 10.000`;
    }
    
    const percentage = Math.min((AppState.sessionQuotaSpent / 10000) * 100, 100);
    if (DOM.quotaProgressFill) {
        DOM.quotaProgressFill.style.width = `${percentage}%`;
    }

    if (percentage >= 80) {
        if (DOM.quotaWarning) DOM.quotaWarning.style.display = 'flex';
        if (DOM.quotaProgressFill) DOM.quotaProgressFill.style.background = 'var(--gradient-warning)';
    } else {
        if (DOM.quotaWarning) DOM.quotaWarning.style.display = 'none';
        if (DOM.quotaProgressFill) DOM.quotaProgressFill.style.background = 'var(--gradient-primary)';
    }
}

// Habilitar/Desabilitar botões dependendo das informações
function validateFormStates() {
    if (DOM.btnSearch) {
        DOM.btnSearch.disabled = false;
    }
    if (DOM.btnSearchNextPage) {
        DOM.btnSearchNextPage.disabled = !AppState.searchNextPageToken;
    }
    
    const hasSelectedVideos = AppState.selectedVideos.size > 0;
    if (DOM.btnStartExtraction) {
        DOM.btnStartExtraction.disabled = !hasSelectedVideos || AppState.isExtracting;
    }
    if (DOM.btnExportSession) {
        DOM.btnExportSession.disabled = AppState.extractedComments.length === 0 && AppState.selectedVideos.size === 0;
    }
}

// ----------------- MÓDULO 1: AMOSTRAGEM DE VÍDEOS -----------------

async function performSearch(loadNextPage = false) {
    const query = DOM.searchQuery.value.trim();
    if (!query) return;

    if (!loadNextPage) {
        // Limpa o estado da extração e seleção anterior ao iniciar uma nova busca de palavras-chave
        AppState.selectedVideos.clear();
        AppState.extractedComments = [];
        AppState.extractionQueue = [];
        AppState.currentQueueIndex = 0;
        AppState.nextCommentPageToken = null;
        AppState.commentsCollectedForCurrentVideo = 0;

        // Reseta a UI de progresso e exportação correspondente
        updateSelectedSummary();
        DOM.moduleExport.style.display = 'none';
        DOM.extractionProgressWrapper.style.display = 'none';
        DOM.extractionProgressPercentage.textContent = '0%';
        DOM.extractionProgressFill.style.width = '0%';
        DOM.extractionLogConsole.innerHTML = '';
    }

    DOM.btnSearch.disabled = true;
    DOM.btnSearch.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Buscando...';

    // Construção dos parâmetros de URL
    let url = `${BACKEND_URL}/api/search?q=${encodeURIComponent(query)}`;
    
    const channelId = DOM.filterChannel.value.trim();
    if (channelId) url += `&channel_id=${encodeURIComponent(channelId)}`;
    
    const after = DOM.filterPublishedAfter.value;
    if (after) url += `&published_after=${encodeURIComponent(new Date(after).toISOString())}`;
    
    const before = DOM.filterPublishedBefore.value;
    if (before) url += `&published_before=${encodeURIComponent(new Date(before).toISOString())}`;
    
    if (loadNextPage && AppState.searchNextPageToken) {
        url += `&page_token=${encodeURIComponent(AppState.searchNextPageToken)}`;
    }

    try {
        const response = await fetch(url);

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || 'Falha ao buscar vídeos.');
        }

        const payload = await response.json();
        
        // Atualiza a cota
        AppState.sessionQuotaSpent += payload.quota.operation_cost;
        updateQuotaUI();

        // Processa os dados
        if (loadNextPage) {
            AppState.searchResults = [...AppState.searchResults, ...payload.data];
        } else {
            AppState.searchResults = payload.data;
            DOM.searchResultsTbody.innerHTML = ''; // Limpa tabela anterior
        }

        AppState.searchNextPageToken = payload.pagination.next_page_token;
        AppState.currentSearchQuery = query;

        renderSearchResults(payload.data);
        DOM.searchResultsWrapper.style.display = 'block';
        
    } catch (err) {
        alert(`Erro na busca: ${err.message}`);
    } finally {
        DOM.btnSearch.disabled = false;
        DOM.btnSearch.innerHTML = '<i class="fa-solid fa-search"></i> Buscar Vídeos';
        validateFormStates();
    }
}

function renderSearchResults(videos) {
    videos.forEach(video => {
        const tr = document.createElement('tr');
        tr.dataset.videoId = video.video_id;

        const isChecked = AppState.selectedVideos.has(video.video_id);

        tr.innerHTML = `
            <td>
                <input type="checkbox" class="custom-checkbox video-select-checkbox" 
                       ${isChecked ? 'checked' : ''} 
                       data-video-id="${video.video_id}">
            </td>
            <td>
                <img src="${video.thumbnail_url}" alt="Thumbnail" class="video-thumbnail">
            </td>
            <td>
                <div class="video-title-td" title="${video.title}">
                    <a href="https://www.youtube.com/watch?v=${video.video_id}" target="_blank" rel="noopener noreferrer" style="color: var(--text-primary); text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
                        ${video.title} <i class="fa-solid fa-up-right-from-square" style="font-size: 10px; color: var(--text-muted)"></i>
                    </a>
                </div>
            </td>
            <td>
                <div class="video-channel-td">${video.channel_title}</div>
            </td>
            <td>
                <div class="video-views-td">
                    <i class="fa-solid fa-eye" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${video.view_count ? video.view_count.toLocaleString() : '0'}
                </div>
            </td>
            <td>
                <div>${new Date(video.published_at).toLocaleDateString()}</div>
            </td>
        `;

        DOM.searchResultsTbody.appendChild(tr);
    });

    // Event Listener para os checkboxes recém-criados
    document.querySelectorAll('.video-select-checkbox').forEach(cb => {
        cb.addEventListener('change', handleVideoSelectionChange);
    });

    DOM.searchResultsCount.textContent = `Mostrando ${AppState.searchResults.length} vídeos encontrados`;
}

/**
 * Ordena a lista searchResults localmente com base na coluna clicada e direção.
 */
function sortSearchResults(column) {
    if (AppState.searchResults.length === 0) return;

    // Determina direção da ordenação
    if (AppState.sortColumn === column) {
        AppState.sortDirection = AppState.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        AppState.sortColumn = column;
        AppState.sortDirection = 'asc';
    }

    // Ordenação dos resultados em memória
    AppState.searchResults.sort((a, b) => {
        let valA = a[column];
        let valB = b[column];

        if (column === 'published_at') {
            return AppState.sortDirection === 'asc' 
                ? new Date(valA) - new Date(valB) 
                : new Date(valB) - new Date(valA);
        }

        if (typeof valA === 'string') {
            return AppState.sortDirection === 'asc'
                ? valA.localeCompare(valB)
                : valB.localeCompare(valA);
        }
        
        // Numérico (se houver)
        return AppState.sortDirection === 'asc' ? valA - valB : valB - valA;
    });

    // Atualiza ícones dos cabeçalhos na UI
    updateSortIcons();

    // Limpa e renderiza novamente a tabela
    DOM.searchResultsTbody.innerHTML = '';
    renderSearchResults(AppState.searchResults);
}

/**
 * Atualiza visualmente os ícones dos cabeçalhos da tabela
 */
function updateSortIcons() {
    const mapping = {
        title: DOM.thTitle,
        channel_title: DOM.thChannel,
        view_count: DOM.thViews,
        published_at: DOM.thPublished
    };

    Object.keys(mapping).forEach(col => {
        const th = mapping[col];
        const icon = th.querySelector('.sort-icon');
        
        if (AppState.sortColumn === col) {
            icon.className = AppState.sortDirection === 'asc' 
                ? 'fa-solid fa-sort-up sort-icon' 
                : 'fa-solid fa-sort-down sort-icon';
            icon.style.opacity = '1';
        } else {
            icon.className = 'fa-solid fa-sort sort-icon';
            icon.style.opacity = '0.6';
        }
    });
}

function handleVideoSelectionChange(e) {
    const videoId = e.target.dataset.videoId;
    const isChecked = e.target.checked;

    if (isChecked) {
        const videoData = AppState.searchResults.find(v => v.video_id === videoId);
        if (videoData) {
            AppState.selectedVideos.set(videoId, videoData);
        }
    } else {
        AppState.selectedVideos.delete(videoId);
    }

    updateSelectedSummary();
}

function toggleAllSearchResults(select) {
    document.querySelectorAll('.video-select-checkbox').forEach(cb => {
        cb.checked = select;
        const videoId = cb.dataset.videoId;
        if (select) {
            const videoData = AppState.searchResults.find(v => v.video_id === videoId);
            if (videoData) AppState.selectedVideos.set(videoId, videoData);
        } else {
            AppState.selectedVideos.delete(videoId);
        }
    });

    updateSelectedSummary();
}

function updateSelectedSummary() {
    DOM.selectedVideosCount.textContent = AppState.selectedVideos.size;
    calculateEstimatedCost();
    validateFormStates();
}

// ----------------- MÓDULO 2: SIMULADOR DE CUSTO E EXTRAÇÃO -----------------

function calculateEstimatedCost() {
    const count = AppState.selectedVideos.size;
    if (count === 0) {
        DOM.estimatedQuotaCost.textContent = '0 unidades';
        DOM.estimatedCostBreakdown.textContent = 'Nenhum vídeo selecionado';
        return;
    }

    const limitStr = DOM.maxCommentsPerVideo.value;
    
    // Custo videos.list (detalhes): 1 unidade de cota por lote de 50 vídeos
    const detailsCost = Math.ceil(count / 50);
    
    if (limitStr === 'all') {
        DOM.estimatedQuotaCost.textContent = `~ ${detailsCost} + ? unidades`;
        DOM.estimatedCostBreakdown.textContent = `1 cota por batch + 1 cota por página de comentário (total real desconhecido)`;
        return;
    }

    const maxComments = parseInt(limitStr);
    const commentPagesPerVideo = Math.ceil(maxComments / 100);
    // Cada página de comentários consome 1 de cota
    const commentsCost = count * commentPagesPerVideo;
    const totalCost = detailsCost + commentsCost;

    DOM.estimatedQuotaCost.textContent = `${totalCost} unidades`;
    DOM.estimatedCostBreakdown.textContent = `${detailsCost} cota(s) de detalhes + ${commentsCost} cota(s) de comentários`;
}

// ----------------- MÓDULO 3: FLUXO DE EXTRAÇÃO PROFUNDA (SEQUENCIAL) -----------------

async function startExtractionWorkflow() {
    if (AppState.isExtracting) return;
    
    // Oculta painel de exportação anterior ao iniciar uma nova coleta
    DOM.moduleExport.style.display = 'none';
    
    AppState.isExtracting = true;
    AppState.pauseRequested = false;
    
    DOM.btnStartExtraction.disabled = true;
    DOM.btnPauseExtraction.style.display = 'inline-flex';
    DOM.extractionProgressWrapper.style.display = 'block';
    
    // Se for uma extração nova (não foi pausada antes ou a anterior foi concluída), reinicia a fila
    if (AppState.extractionQueue.length === 0 || AppState.currentQueueIndex === 0 || AppState.currentQueueIndex >= AppState.extractionQueue.length) {
        AppState.extractionQueue = Array.from(AppState.selectedVideos.keys());
        AppState.currentQueueIndex = 0;
        AppState.extractedComments = [];
        AppState.nextCommentPageToken = null;
        AppState.commentsCollectedForCurrentVideo = 0;
        
        // Reset da barra de progresso na UI
        DOM.extractionProgressPercentage.textContent = '0%';
        DOM.extractionProgressFill.style.width = '0%';
        
        DOM.extractionLogConsole.innerHTML = '';
        logConsole(`Iniciando nova extração profunda para ${AppState.extractionQueue.length} vídeo(s)...`, 'success');
        
        // Fase 1: Buscar métricas e detalhes reais em lotes de 50 vídeos
        await fetchSelectedVideosDetails();
    } else {
        logConsole(`Retomando extração do vídeo ${AppState.currentQueueIndex + 1} de ${AppState.extractionQueue.length}...`, 'warning');
    }

    // Processa a fila de extração de comentários sequencialmente
    await processExtractionQueue();
}

async function fetchSelectedVideosDetails() {
    logConsole('Coletando métricas e estatísticas dos vídeos selecionados...', 'info');
    const ids = Array.from(AppState.selectedVideos.keys());
    
    try {
        const response = await fetch(`${BACKEND_URL}/api/videos/details`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ video_ids: ids })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || 'Erro ao carregar detalhes dos vídeos.');
        }

        const payload = await response.json();
        
        // Atualiza a cota gasta no backend
        AppState.sessionQuotaSpent += payload.quota.operation_cost;
        updateQuotaUI();

        // Atualiza as informações detalhadas em nosso Map de selecionados
        payload.data.forEach(detail => {
            AppState.selectedVideos.set(detail.video_id, detail);
        });

        logConsole('Estatísticas dos vídeos coletadas com sucesso.', 'success');
    } catch (err) {
        logConsole(`Falha ao obter métricas dos vídeos: ${err.message}. Continuando com dados básicos da busca.`, 'error');
    }
}

async function processExtractionQueue() {
    const maxCommentsLimit = DOM.maxCommentsPerVideo.value;
    
    while (AppState.currentQueueIndex < AppState.extractionQueue.length && !AppState.pauseRequested) {
        const videoId = AppState.extractionQueue[AppState.currentQueueIndex];
        const videoData = AppState.selectedVideos.get(videoId);
        const videoTitle = videoData ? videoData.title : videoId;
        
        logConsole(`[Vídeo ${AppState.currentQueueIndex + 1}/${AppState.extractionQueue.length}] Extraindo comentários de: "${videoTitle}"...`, 'info');
        
        let hasMorePages = true;
        
        while (hasMorePages && !AppState.pauseRequested) {
            // Define o máximo de comentários restantes para este vídeo
            let maxResults = 100;
            if (maxCommentsLimit !== 'all') {
                const limit = parseInt(maxCommentsLimit);
                const remaining = limit - AppState.commentsCollectedForCurrentVideo;
                if (remaining <= 0) {
                    hasMorePages = false;
                    break;
                }
                maxResults = Math.min(remaining, 100);
            }

            try {
                let url = `${BACKEND_URL}/api/comments?video_id=${videoId}&max_results=${maxResults}`;
                if (AppState.nextCommentPageToken) {
                    url += `&page_token=${encodeURIComponent(AppState.nextCommentPageToken)}`;
                }

                const response = await fetch(url);

                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || 'Falha ao coletar página de comentários.');
                }

                const payload = await response.json();
                
                // Contabilidade
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                // Salva comentários
                AppState.extractedComments = [...AppState.extractedComments, ...payload.data];
                AppState.commentsCollectedForCurrentVideo += payload.data.length;
                AppState.nextCommentPageToken = payload.pagination.next_page_token;

                logConsole(`Coletados +${payload.data.length} comentários (Total para este vídeo: ${AppState.commentsCollectedForCurrentVideo}).`, 'info');

                // Verifica se há próxima página e se não bateu o limite
                if (!AppState.nextCommentPageToken) {
                    hasMorePages = false;
                }
                
                // Pequena pausa (micro-delay de 100ms) para não sobrecarregar
                await new Promise(resolve => setTimeout(resolve, 100));

            } catch (err) {
                logConsole(`Erro ao coletar do vídeo: ${err.message}`, 'error');
                hasMorePages = false; // Avança para o próximo ou aborta
            }
        }

        if (AppState.pauseRequested) {
            break;
        }

        // Passa para o próximo vídeo
        logConsole(`Concluído vídeo: "${videoTitle}" (Total extraído: ${AppState.commentsCollectedForCurrentVideo}).`, 'success');
        AppState.currentQueueIndex++;
        AppState.nextCommentPageToken = null; // Reinicia para o próximo vídeo
        AppState.commentsCollectedForCurrentVideo = 0; // Reinicia contagem

        // Atualiza a barra de progresso da fila global
        const percent = Math.round((AppState.currentQueueIndex / AppState.extractionQueue.length) * 100);
        DOM.extractionProgressPercentage.textContent = `${percent}%`;
        DOM.extractionProgressFill.style.width = `${percent}%`;
    }

    // Finalização do loop
    AppState.isExtracting = false;
    DOM.btnPauseExtraction.style.display = 'none';
    validateFormStates();

    if (AppState.pauseRequested) {
        logConsole('Coleta pausada pelo pesquisador. O progresso atual foi preservado.', 'warning');
    } else {
        logConsole(`Coleta profunda totalmente concluída! ${AppState.extractedComments.length} comentário(s) no total.`, 'success');
        showExportModule();
    }
}

function pauseExtractionWorkflow() {
    AppState.pauseRequested = true;
    DOM.btnPauseExtraction.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pausando...';
    DOM.btnPauseExtraction.disabled = true;
}

function showExportModule() {
    DOM.extractionResultsSummary.textContent = `Foram extraídos com sucesso ${AppState.extractedComments.length.toLocaleString()} comentário(s) do conjunto de ${AppState.selectedVideos.size} vídeo(s) analisado(s).`;
    DOM.moduleExport.style.display = 'block';
    
    // Rola para a tela de exportação
    DOM.moduleExport.scrollIntoView({ behavior: 'smooth' });
}

// ----------------- MÓDULO 4: SAFE RESUME (SESSÃO JSON) -----------------

function exportSessionState() {
    // Nota de Segurança: A chave api_key não é adicionada no JSON exportado
    const sessionData = {
        sessionQuotaSpent: AppState.sessionQuotaSpent,
        selectedVideos: Array.from(AppState.selectedVideos.entries()),
        extractedComments: AppState.extractedComments,
        extractionQueue: AppState.extractionQueue,
        currentQueueIndex: AppState.currentQueueIndex,
        nextCommentPageToken: AppState.nextCommentPageToken,
        commentsCollectedForCurrentVideo: AppState.commentsCollectedForCurrentVideo
    };

    const blob = new Blob([JSON.stringify(sessionData, null, 2)], { type: 'application/json' });
    const filename = `qualitube_sessao_${Date.now()}.json`;
    ExportUtils.triggerDownload(blob, filename);
}

function importSessionState(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const data = JSON.parse(evt.target.result);
            
            // Restaura o estado na memória do App
            AppState.sessionQuotaSpent = data.sessionQuotaSpent || 0;
            AppState.selectedVideos = new Map(data.selectedVideos || []);
            AppState.extractedComments = data.extractedComments || [];
            AppState.extractionQueue = data.extractionQueue || [];
            AppState.currentQueueIndex = data.currentQueueIndex || 0;
            AppState.nextCommentPageToken = data.nextCommentPageToken || null;
            AppState.commentsCollectedForCurrentVideo = data.commentsCollectedForCurrentVideo || 0;

            // Restaura a UI
            updateQuotaUI();
            updateSelectedSummary();
            
            // Se existirem comentários já coletados, mostra o painel de exportação para download parcial
            if (AppState.extractedComments.length > 0) {
                showExportModule();
            }

            alert(AppState.language === 'pt' ? 'Progresso da sessão carregado com sucesso!' : 'Session progress loaded successfully!');
            
            // Reinicia logs
            DOM.extractionLogConsole.innerHTML = '';
            logConsole('Sessão importada com sucesso.', 'success');
            logConsole(`Fila restaurada: vídeo ${AppState.currentQueueIndex} de ${AppState.extractionQueue.length}.`, 'info');
            
            // Exibe o console se estava em progresso
            if (AppState.extractionQueue.length > 0) {
                DOM.extractionProgressWrapper.style.display = 'block';
                const percent = Math.round((AppState.currentQueueIndex / AppState.extractionQueue.length) * 100);
                DOM.extractionProgressPercentage.textContent = `${percent}%`;
                DOM.extractionProgressFill.style.width = `${percent}%`;
            }

        } catch (err) {
            alert('Erro ao decodificar arquivo de sessão: ' + err.message);
        }
    };
    reader.readAsText(file);
}

// ----------------- MÓDULO 5: CONTROLE DE ABAS E ANÁLISE DE CANAL -----------------

/**
 * Alterna dinamicamente entre os módulos do aplicativo.
 */
function switchModule(moduleName) {
    // Altera classe ativa nos botões do menu
    document.querySelectorAll('.tab-btn').forEach(btn => {
        if (btn.dataset.module === moduleName) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Altera visibilidade dos containers de módulos
    document.querySelectorAll('.module-content').forEach(content => {
        content.classList.remove('active');
    });

    const targetContent = document.getElementById(`${moduleName}-module-content`);
    if (targetContent) {
        targetContent.classList.add('active');
    }
}

/**
 * Executa a busca e análise de canal através da API.
 */
async function performChannelAnalysis() {
    const query = DOM.channelQuery.value.trim();
    if (!query) return;

    DOM.btnSearchChannel.disabled = true;
    DOM.btnSearchChannel.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Analisando...';
    DOM.channelResultWrapper.style.display = 'none';
    DOM.channelVideosExtractionPanel.style.display = 'none';
    DOM.channelCommentsExtractionPanel.style.display = 'none';

    // Limpa o estado anterior do canal para evitar misturar dados de sessões anteriores
    AppState.channelVideos = [];
    AppState.allChannelVideos = [];
    AppState.channelCommentsQueue = [];
    AppState.channelExtractedComments = [];
    AppState.currentChannelCommentsQueueIndex = 0;
    AppState.channelCommentsNextPageToken = null;
    AppState.channelCommentsCollectedForCurrentVideo = 0;
    AppState.currentChannelId = '';
    AppState.currentChannelPublishedAt = '';
    AppState.currentChannelUploadsPlaylistId = '';
    AppState.currentChannelVideoCount = 0;
    AppState.channelVideosCurrentPage = 1;

    // Reseta elementos de UI do canal correspondentes para um estado limpo
    DOM.channelVideosTbody.innerHTML = '';
    DOM.channelCommentsLogConsole.innerHTML = '';
    DOM.channelCommentsExportWrapper.style.display = 'none';
    DOM.channelCommentsProgressWrapper.style.display = 'none';
    DOM.channelVideosResultsWrapper.style.display = 'none';
    DOM.channelVideosProgressWrapper.style.display = 'none';
    if (DOM.channelVideosPagination) {
        DOM.channelVideosPagination.style.display = 'none';
    }
    if (DOM.channelVideosScope) {
        DOM.channelVideosScope.value = 'all';
    }
    if (DOM.channelVideosSearchMethod) {
        DOM.channelVideosSearchMethod.value = 'uploads';
    }
    if (DOM.channelVideosDatesWrapper) {
        DOM.channelVideosDatesWrapper.style.display = 'none';
    }
    resetChannelVideosDateRanges();
    hideChannelVideosTruncationWarning();
    hideChannelVideosAuditSummary();
    if (typeof hideChannelVideosAuditSummary === 'function') {
        hideChannelVideosAuditSummary();
    }

    try {
        const url = `${BACKEND_URL}/api/channel?q=${encodeURIComponent(query)}`;
        const response = await fetch(url);

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || 'Falha ao analisar o canal.');
        }

        const payload = await response.json();
        
        // Atualiza cota gasta
        AppState.sessionQuotaSpent += payload.quota.operation_cost;
        updateQuotaUI();

        // Renderiza metadados do canal
        const channel = payload.data;
        
        DOM.channelAvatar.src = channel.thumbnail_url;
        DOM.channelTitleDisplay.textContent = channel.title;
        
        // Tags
        DOM.tagChannelHandle.textContent = channel.custom_url ? channel.custom_url : '@SemHandle';
        DOM.tagChannelId.innerHTML = `<i class="fa-regular fa-copy"></i> ${channel.channel_id}`;
        DOM.tagChannelCountry.textContent = channel.country ? `País: ${channel.country}` : 'País: Não Informado';
        
        // Descrição
        DOM.channelDescription.textContent = channel.description ? channel.description : 'Sem descrição no canal.';
        
        // Estatísticas
        DOM.channelMetricSubscribers.textContent = channel.subscriber_count.toLocaleString();
        DOM.channelMetricVideos.textContent = channel.video_count.toLocaleString();
        DOM.channelMetricViews.textContent = channel.view_count.toLocaleString();
        
        // Guarda estado do canal para extração de vídeos
        AppState.currentChannelId = channel.channel_id || '';
        AppState.currentChannelPublishedAt = channel.published_at || '';
        AppState.currentChannelUploadsPlaylistId = channel.uploads_playlist_id;
        AppState.currentChannelVideoCount = channel.video_count;
        updateChannelCreatedTag();

        // Resetar UI de extração de vídeos anterior e atualizar estimativa de cota
        DOM.channelVideosResultsWrapper.style.display = 'none';
        DOM.channelVideosProgressWrapper.style.display = 'none';
        DOM.btnStartChannelVideosExtraction.disabled = false;
        updateChannelVideosScopeUI();

        // Exibe o painel de listagem de vídeos do canal
        DOM.channelVideosExtractionPanel.style.display = 'block';

        // Exibe o painel de extração de comentários do canal por padrão
        DOM.channelCommentsExtractionPanel.style.display = 'block';
        DOM.btnStartChannelCommentsExtraction.disabled = false;
        DOM.btnStartChannelCommentsExtraction.title = "";
        DOM.channelCommentsExportWrapper.style.display = 'none';
        DOM.channelCommentsProgressWrapper.style.display = 'none';
        calculateChannelCommentsEstimatedCost();

        DOM.channelResultWrapper.style.display = 'block';

    } catch (err) {
        alert(`Erro ao analisar canal: ${err.message}`);
    } finally {
        DOM.btnSearchChannel.disabled = false;
        DOM.btnSearchChannel.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i> Analisar Canal';
        validateFormStates();
    }
}

/**
 * Adiciona uma nova linha de intervalo de datas (Data Inicial + Data Final) na Listagem de Vídeos do Canal.
 */
function addChannelVideosDateRangeRow(startVal = '', endVal = '') {
    if (!DOM.channelVideosDateRangesList) return;

    const row = document.createElement('div');
    row.className = 'date-range-row';
    row.innerHTML = `
        <div class="input-field">
            <label class="label-date-start"></label>
            <input type="date" class="channel-videos-date-start" value="${startVal}">
        </div>
        <div class="input-field">
            <label class="label-date-end"></label>
            <input type="date" class="channel-videos-date-end" value="${endVal}">
        </div>
        <button type="button" class="btn btn-outline btn-remove-date-range" title="Remover intervalo" aria-label="Remover intervalo">
            <i class="fa-solid fa-trash-can"></i>
        </button>
    `;
    DOM.channelVideosDateRangesList.appendChild(row);
    syncChannelVideosDateRangeControls();
}

/**
 * Reinicia a lista de intervalos de datas para 1 linha vazia.
 */
function resetChannelVideosDateRanges() {
    if (!DOM.channelVideosDateRangesList) return;
    DOM.channelVideosDateRangesList.innerHTML = '';
    addChannelVideosDateRangeRow();
}

/**
 * Sincroniza rótulos (i18n) e visibilidade do botão de remover nos intervalos de datas.
 */
function syncChannelVideosDateRangeControls() {
    if (!DOM.channelVideosDateRangesList) return;
    const lang = AppState.language || 'pt';
    const t = (typeof translations !== 'undefined' && translations[lang]) ? translations[lang] : {};
    const startLabel = t.label_date_start || 'Data Inicial';
    const endLabel = t.label_date_end || 'Data Final';
    const removeTitle = t.btn_remove_date_range_title || 'Remover intervalo';

    const rows = DOM.channelVideosDateRangesList.querySelectorAll('.date-range-row');
    const canRemove = rows.length > 1;

    rows.forEach((row) => {
        const lblStart = row.querySelector('.label-date-start');
        const lblEnd = row.querySelector('.label-date-end');
        const btnRemove = row.querySelector('.btn-remove-date-range');
        if (lblStart) lblStart.textContent = startLabel;
        if (lblEnd) lblEnd.textContent = endLabel;
        if (btnRemove) {
            btnRemove.title = removeTitle;
            btnRemove.setAttribute('aria-label', removeTitle);
            btnRemove.style.display = canRemove ? 'inline-flex' : 'none';
        }
    });
}

/**
 * Lê e valida todos os intervalos de datas configurados na Listagem de Vídeos do Canal.
 * Preserva o fuso horário local (T00:00:00 / T23:59:59.999).
 */
function getChannelVideosDateRanges() {
    if (!DOM.channelVideosDateRangesList) {
        return { ranges: [], error: 'Container de datas não encontrado.' };
    }

    const rows = Array.from(DOM.channelVideosDateRangesList.querySelectorAll('.date-range-row'));
    const ranges = [];
    const isEn = AppState.language === 'en';

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const startInput = row.querySelector('.channel-videos-date-start');
        const endInput = row.querySelector('.channel-videos-date-end');
        const startStr = startInput ? startInput.value : '';
        const endStr = endInput ? endInput.value : '';

        if (!startStr && !endStr) {
            continue;
        }

        const start = startStr ? new Date(startStr + 'T00:00:00') : null;
        const end = endStr ? new Date(endStr + 'T23:59:59.999') : null;

        if (start && end && start > end) {
            const msg = rows.length > 1
                ? (isEn
                    ? `In date range #${i + 1}, the Start Date cannot be after the End Date.`
                    : `No intervalo #${i + 1}, a Data Inicial não pode ser posterior à Data Final.`)
                : (isEn
                    ? 'The Start Date cannot be after the End Date.'
                    : 'A Data Inicial não pode ser posterior à Data Final.');
            return { ranges: [], error: msg };
        }

        ranges.push({ start, end, startStr, endStr });
    }

    if (ranges.length === 0) {
        return {
            ranges: [],
            error: isEn
                ? 'Please provide a Start Date and/or End Date in at least one date range.'
                : 'Por favor, informe a Data Inicial e/ou a Data Final em pelo menos um intervalo.'
        };
    }

    return { ranges, error: null };
}

/**
 * Verifica se a data de publicação pertence a pelo menos um dos intervalos informados.
 */
function videoMatchesAnyDateRange(publishDate, ranges) {
    if (!(publishDate instanceof Date) || isNaN(publishDate.getTime())) {
        return false;
    }
    return ranges.some(r => {
        if (r.start && publishDate < r.start) return false;
        if (r.end && publishDate > r.end) return false;
        return true;
    });
}

/**
 * Oculta o banner de aviso de truncamento da API na Listagem de Vídeos do Canal.
 */
function hideChannelVideosTruncationWarning() {
    if (DOM.channelVideosTruncationWarning) {
        DOM.channelVideosTruncationWarning.style.display = 'none';
    }
    if (DOM.channelVideosTruncationWarningText) {
        DOM.channelVideosTruncationWarningText.innerHTML = '';
    }
}

/**
 * Oculta o resumo de auditoria por intervalo da Listagem de Vídeos do Canal.
 */
function hideChannelVideosAuditSummary() {
    if (DOM.channelVideosAuditSummary) {
        DOM.channelVideosAuditSummary.style.display = 'none';
        DOM.channelVideosAuditSummary.innerHTML = '';
    }
}

/**
 * Exibe o resumo por intervalo com total de vídeos e datas mais antiga/recente alcançadas.
 */
function showChannelVideosAuditSummary(rangeSummaries) {
    if (!DOM.channelVideosAuditSummary || !rangeSummaries || rangeSummaries.length === 0) return;
    const isEn = AppState.language === 'en';
    const locale = isEn ? 'en-US' : 'pt-BR';

    const itemsHtml = rangeSummaries.map(s => {
        const rangeLabel = `${s.start.toLocaleDateString(locale)} – ${s.end.toLocaleDateString(locale)}`;
        if (s.count === 0 || s.oldestMs === null || s.newestMs === null) {
            return isEn
                ? `<li><strong>Range ${s.index} (${rangeLabel}):</strong> 0 videos found</li>`
                : `<li><strong>Intervalo ${s.index} (${rangeLabel}):</strong> 0 vídeos encontrados</li>`;
        }
        const oldestStr = new Date(s.oldestMs).toLocaleDateString(locale);
        const newestStr = new Date(s.newestMs).toLocaleDateString(locale);
        return isEn
            ? `<li><strong>Range ${s.index} (${rangeLabel}):</strong> ${s.count.toLocaleString(locale)} video(s) · oldest: <strong>${oldestStr}</strong> · newest: <strong>${newestStr}</strong></li>`
            : `<li><strong>Intervalo ${s.index} (${rangeLabel}):</strong> ${s.count.toLocaleString(locale)} vídeo(s) · mais antigo: <strong>${oldestStr}</strong> · mais recente: <strong>${newestStr}</strong></li>`;
    }).join('');

    const title = isEn ? 'Audit summary by date range:' : 'Resumo de cobertura por intervalo:';
    DOM.channelVideosAuditSummary.innerHTML = `<strong>${title}</strong><ul class="audit-summary-list">${itemsHtml}</ul>`;
    DOM.channelVideosAuditSummary.style.display = 'block';
}

/**
 * Atualiza a tag de data de criação do canal no card de metadados.
 */
function updateChannelCreatedTag() {
    if (!DOM.tagChannelCreated) return;
    const isEn = AppState.language === 'en';
    const locale = isEn ? 'en-US' : 'pt-BR';
    const prefix = isEn ? 'Created on: ' : 'Criado em: ';

    if (!AppState.currentChannelPublishedAt) {
        DOM.tagChannelCreated.textContent = `${prefix}${isEn ? 'Unknown' : 'Não Informado'}`;
        return;
    }

    const d = new Date(AppState.currentChannelPublishedAt);
    if (isNaN(d.getTime())) {
        DOM.tagChannelCreated.textContent = `${prefix}${isEn ? 'Unknown' : 'Não Informado'}`;
        return;
    }

    DOM.tagChannelCreated.textContent = `${prefix}${d.toLocaleDateString(locale)}`;
}

/**
 * Conta os intervalos de datas válidos atualmente preenchidos (sem exibir alertas).
 */
function countSelectedDateRanges() {
    if (!DOM.channelVideosDateRangesList) return { rangeCount: 0, hasIncomplete: false };
    const rows = Array.from(DOM.channelVideosDateRangesList.querySelectorAll('.date-range-row'));
    let rangeCount = 0;
    let hasIncomplete = false;

    for (const row of rows) {
        const startStr = row.querySelector('.channel-videos-date-start')?.value || '';
        const endStr = row.querySelector('.channel-videos-date-end')?.value || '';
        if (!startStr && !endStr) continue;
        if (!startStr || !endStr) {
            hasIncomplete = true;
            continue;
        }
        const start = new Date(startStr + 'T00:00:00');
        const end = new Date(endStr + 'T23:59:59.999');
        if (start <= end) {
            rangeCount++;
        } else {
            hasIncomplete = true;
        }
    }

    return { rangeCount, hasIncomplete };
}

/**
 * Exibe aviso transparente caso a API encerre a paginação antes de cruzar a menor Data Inicial.
 */
function showChannelVideosTruncationWarning(inspectedCount, oldestDateSeen, earliestStart) {
    if (!DOM.channelVideosTruncationWarning || !DOM.channelVideosTruncationWarningText) return;

    const isEn = AppState.language === 'en';
    const locale = isEn ? 'en-US' : 'pt-BR';
    const oldestStr = oldestDateSeen
        ? oldestDateSeen.toLocaleDateString(locale)
        : (isEn ? 'none (0 videos returned)' : 'nenhum (0 vídeos retornados)');
    const earliestStr = earliestStart ? earliestStart.toLocaleDateString(locale) : '';
    const countStr = inspectedCount.toLocaleString(locale);

    if (isEn) {
        DOM.channelVideosTruncationWarningText.innerHTML = `
            <strong>Collection ended before reaching the earliest Start Date (${earliestStr}):</strong>
            The YouTube Data API v3 stopped returning pages after scanning <strong>${countStr}</strong> video(s).
            The oldest video reached was published on <strong>${oldestStr}</strong>.
            On very large channels, the <code>uploads</code> playlist may be truncated by the API (~20,000 videos limit), or the channel may have no older videos.
            <div class="truncation-warning-actions">
                <button type="button" class="btn btn-xs btn-switch-historical">
                    <i class="fa-solid fa-clock-rotate-left"></i> Switch to Historical Search by Range
                </button>
            </div>
        `;
    } else {
        DOM.channelVideosTruncationWarningText.innerHTML = `
            <strong>A paginação foi encerrada antes de alcançar a menor Data Inicial (${earliestStr}):</strong>
            A YouTube Data API v3 parou de retornar páginas após percorrer <strong>${countStr}</strong> vídeo(s).
            O vídeo mais antigo alcançado foi publicado em <strong>${oldestStr}</strong>.
            Em canais muito grandes, a playlist <code>uploads</code> pode sofrer truncamento pela API (teto histórico de ~20.000 vídeos), ou o canal não possui vídeos mais antigos.
            <div class="truncation-warning-actions">
                <button type="button" class="btn btn-xs btn-switch-historical">
                    <i class="fa-solid fa-clock-rotate-left"></i> Usar Busca Histórica por Intervalo
                </button>
            </div>
        `;
    }

    DOM.channelVideosTruncationWarning.style.display = 'flex';
}

/**
 * Controla a exibição dos campos de data na Listagem de Vídeos do Canal.
 */
function handleChannelVideosScopeChange() {
    const scope = DOM.channelVideosScope ? DOM.channelVideosScope.value : 'all';
    if (DOM.channelVideosDatesWrapper) {
        DOM.channelVideosDatesWrapper.style.display = scope === 'date' ? 'flex' : 'none';
    }
    updateChannelVideosScopeUI();
}

/**
 * Atualiza o texto do botão e a estimativa de cota na Listagem de Vídeos do Canal.
 */
function updateChannelVideosScopeUI() {
    const scope = DOM.channelVideosScope ? DOM.channelVideosScope.value : 'all';
    const method = (scope === 'date' && DOM.channelVideosSearchMethod) ? DOM.channelVideosSearchMethod.value : 'uploads';
    const isEn = AppState.language === 'en';
    const totalVideos = AppState.currentChannelVideoCount || 0;
    const scanPages = Math.ceil(totalVideos / 50);
    const maxEstimatedCost = scanPages * 2;

    if (!AppState.isExtractingChannelVideos && DOM.btnStartChannelVideosExtraction) {
        if (scope === 'date') {
            const label = (typeof translations !== 'undefined' && translations[AppState.language] && translations[AppState.language].btn_start_channel_videos_date_extraction)
                ? translations[AppState.language].btn_start_channel_videos_date_extraction
                : 'Listar vídeos entre as datas';
            DOM.btnStartChannelVideosExtraction.innerHTML = `<i class="fa-solid fa-calendar-days"></i> ${label}`;
        } else {
            const label = (typeof translations !== 'undefined' && translations[AppState.language] && translations[AppState.language].btn_start_channel_videos_extraction)
                ? translations[AppState.language].btn_start_channel_videos_extraction
                : 'Listar todos os vídeos do canal';
            DOM.btnStartChannelVideosExtraction.innerHTML = `<i class="fa-solid fa-play"></i> ${label}`;
        }
    }

    if (scope === 'date' && method === 'historical_search') {
        const { rangeCount, hasIncomplete } = countSelectedDateRanges();
        if (rangeCount > 0) {
            DOM.channelVideosEstimatedCost.textContent = isEn
                ? `~100 units / 50 videos (${rangeCount} range${rangeCount > 1 ? 's' : ''})`
                : `~100 unid. / 50 vídeos (${rangeCount} intervalo${rangeCount > 1 ? 's' : ''})`;
        } else {
            DOM.channelVideosEstimatedCost.textContent = isEn ? '~100 units / 50 videos' : '~100 unid. / 50 vídeos';
        }

        const incompleteNote = hasIncomplete
            ? (isEn ? ' Fill both Start and End Date in each range.' : ' Informe Data Inicial e Data Final em cada intervalo.')
            : '';
        DOM.channelVideosCostBreakdown.textContent = isEn
            ? `~1 Search Query (100 units) per 50 videos found in the date range(s) + 1 unit per 50 videos (videos.list). Ranges with over 200 videos automatically advance the time cursor (publishedBefore).${incompleteNote}`
            : `~1 Search Query (100 unid.) a cada 50 vídeos encontrados no(s) intervalo(s) + 1 unid. a cada 50 vídeos (videos.list). Intervalos com mais de 200 vídeos avançam automaticamente o cursor temporal (publishedBefore).${incompleteNote}`;
        return;
    }

    if (AppState.allChannelVideos && AppState.allChannelVideos.length > 0) {
        DOM.channelVideosEstimatedCost.textContent = isEn ? '0 units (cached)' : '0 unidades (em cache)';
        DOM.channelVideosCostBreakdown.textContent = isEn
            ? `All ${AppState.allChannelVideos.length} videos from this channel are already loaded in this session. Filtering will not consume new quota.`
            : `Todos os ${AppState.allChannelVideos.length} vídeos deste canal já foram carregados nesta sessão. A filtragem não consumirá nova cota.`;
        return;
    }

    if (scope === 'date') {
        DOM.channelVideosEstimatedCost.textContent = totalVideos > 0
            ? (isEn ? `Up to ${scanPages} (+ details)` : `Até ${scanPages} (+ detalhes)`)
            : (isEn ? '0 units' : '0 unidades');
        DOM.channelVideosCostBreakdown.textContent = isEn
            ? `~1 unit per 50 videos scanned (playlistItems.list) + 1 unit per 50 videos matched in the date range(s) (videos.list). Theoretical max: ${maxEstimatedCost} units. Scanning stops automatically once past the earliest Start Date.`
            : `~1 unidade a cada 50 vídeos verificados na varredura (playlistItems.list) + 1 unidade a cada 50 vídeos encontrados no(s) intervalo(s) (videos.list). Máximo teórico: ${maxEstimatedCost} unidades. A varredura para automaticamente ao cruzar a menor Data Inicial.`;
    } else {
        DOM.channelVideosEstimatedCost.textContent = isEn ? `${maxEstimatedCost} units` : `${maxEstimatedCost} unidades`;
        DOM.channelVideosCostBreakdown.textContent = isEn
            ? `Calculated cost: 2 quota units per 50 videos (1 scan + 1 details; total of ${totalVideos.toLocaleString()} videos).`
            : `Custo calculado: 2 unidades de cota a cada 50 vídeos (1 varredura + 1 detalhes; total de ${totalVideos.toLocaleString()} vídeos).`;
    }
}

/**
 * Inicia o fluxo de extração e listagem de vídeos de um canal (todos ou entre um ou mais intervalos de datas).
 */
async function startChannelVideosExtractionWorkflow() {
    if (AppState.isExtractingChannelVideos) return;
    if (!AppState.currentChannelUploadsPlaylistId) {
        alert('Por favor, faça a análise de um canal primeiro.');
        return;
    }

    hideChannelVideosTruncationWarning();
    hideChannelVideosAuditSummary();

    const scope = DOM.channelVideosScope ? DOM.channelVideosScope.value : 'all';
    const method = (scope === 'date' && DOM.channelVideosSearchMethod) ? DOM.channelVideosSearchMethod.value : 'uploads';
    let ranges = [];

    if (scope === 'date') {
        const parsed = getChannelVideosDateRanges();
        if (parsed.error) {
            alert(parsed.error);
            return;
        }
        ranges = parsed.ranges;

        if (method === 'historical_search') {
            if (!AppState.currentChannelId) {
                alert('ID do canal não encontrado. Analise o canal novamente.');
                return;
            }
            const missingBounds = ranges.some(r => !r.startStr || !r.endStr);
            if (missingBounds) {
                alert(AppState.language === 'en'
                    ? 'In Historical Search by Range mode, please provide both Start Date and End Date in every range.'
                    : 'No modo Busca Histórica por Intervalo, informe tanto a Data Inicial quanto a Data Final em cada intervalo.');
                return;
            }
        }
    }

    // Se todos os vídeos do canal já estiverem carregados em memória (modo uploads/all), filtra localmente sem gastar cota
    if (method !== 'historical_search' && AppState.allChannelVideos && AppState.allChannelVideos.length > 0) {
        if (scope === 'date') {
            AppState.channelVideos = AppState.allChannelVideos.filter(video =>
                videoMatchesAnyDateRange(new Date(video.published_at), ranges)
            );
        } else {
            AppState.channelVideos = [...AppState.allChannelVideos];
        }

        renderChannelVideosPage(1);
        DOM.channelVideosProgressWrapper.style.display = 'block';
        DOM.channelVideosProgressFill.style.width = '100%';
        DOM.channelVideosProgressPercentage.textContent = '100%';
        DOM.channelVideosStatusText.textContent = scope === 'date'
            ? `Filtro concluído! ${AppState.channelVideos.length} vídeo(s) encontrado(s) no(s) intervalo(s) selecionado(s).`
            : `Listagem concluída! Total de ${AppState.channelVideos.length} vídeos.`;
        DOM.channelVideosCountTitle.textContent = `Vídeos Listados (${AppState.channelVideos.length})`;
        DOM.channelVideosResultsWrapper.style.display = 'block';
        calculateChannelCommentsEstimatedCost();
        return;
    }

    AppState.isExtractingChannelVideos = true;
    DOM.btnStartChannelVideosExtraction.disabled = true;
    DOM.btnStartChannelVideosExtraction.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Extraindo...';

    // Configura e mostra barra de progresso
    DOM.channelVideosProgressWrapper.style.display = 'block';
    DOM.channelVideosProgressFill.style.width = '0%';
    DOM.channelVideosProgressPercentage.textContent = '0%';
    DOM.channelVideosStatusText.textContent = 'Iniciando extração...';

    // Oculta resultados anteriores e limpa a tabela
    DOM.channelVideosResultsWrapper.style.display = 'none';
    DOM.channelVideosTbody.innerHTML = '';
    if (DOM.channelVideosPagination) {
        DOM.channelVideosPagination.style.display = 'none';
    }
    AppState.channelVideos = [];
    AppState.channelVideosCurrentPage = 1;

    const playlistId = AppState.currentChannelUploadsPlaylistId;
    const totalVideos = AppState.currentChannelVideoCount;
    let nextPageToken = null;
    let hasMore = true;
    let stoppedEarlyByDate = false;
    let inspectedCount = 0;
    let matchedCount = 0;
    let runQuotaSpent = 0;
    let oldestDateSeen = null;
    const allFetchedInThisRun = [];
    const pendingVideoIds = [];
    const seenVideoIds = new Set();

    // Só podemos encerrar a varredura antecipadamente quando TODOS os intervalos possuem Data Inicial
    const earliestStart = (scope === 'date' && method === 'uploads' && ranges.every(r => r.start !== null))
        ? new Date(Math.min(...ranges.map(r => r.start.getTime())))
        : null;

    /**
     * Descarrega o buffer de IDs válidos para /api/videos/details em lotes de 50
     * (ou o restante quando force=true ao final da paginação).
     */
    async function flushPendingVideoDetails(force = false) {
        while (pendingVideoIds.length >= 50 || (force && pendingVideoIds.length > 0)) {
            const batchIds = pendingVideoIds.splice(0, 50);
            const detailsResponse = await fetch(`${BACKEND_URL}/api/videos/details`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ video_ids: batchIds })
            });

            if (!detailsResponse.ok) {
                const errData = await detailsResponse.json();
                throw new Error(errData.detail || 'Falha ao obter detalhes dos vídeos.');
            }

            const detailsPayload = await detailsResponse.json();
            runQuotaSpent += detailsPayload.quota.operation_cost;
            AppState.sessionQuotaSpent += detailsPayload.quota.operation_cost;
            updateQuotaUI();

            const detailedVideos = detailsPayload.data || [];
            if (detailedVideos.length > 0) {
                AppState.channelVideos = [...AppState.channelVideos, ...detailedVideos];
                if (AppState.channelVideosCurrentPage === 1 && DOM.channelVideosTbody.children.length < AppState.channelVideosPageSize) {
                    renderChannelVideosPage(1);
                }
            }
        }
    }

    try {
        if (scope === 'date' && method === 'historical_search') {
            const CURSOR_WINDOW_CAP = 200;
            const SILENT_CUTOFF_GAP_MS = 6 * 60 * 60 * 1000;
            let searchQueriesUsed = 0;
            let cursorLoopWarning = false;
            const rangeSummaries = [];

            for (let rIdx = 0; rIdx < ranges.length; rIdx++) {
                const r = ranges[rIdx];
                const startMs = r.start.getTime();
                const startISO = new Date(startMs).toISOString();
                let currentEndMs = r.end.getTime();
                const rangeVideoIds = new Set();
                let rangeMinMs = null;
                let rangeMaxMs = null;

                const basePct = Math.round((rIdx / ranges.length) * 100);
                DOM.channelVideosProgressFill.style.width = `${basePct}%`;
                DOM.channelVideosProgressPercentage.textContent = `${basePct}%`;
                DOM.channelVideosStatusText.textContent = `Intervalo ${rIdx + 1}/${ranges.length} · ${matchedCount.toLocaleString()} vídeo(s) encontrado(s) · ${searchQueriesUsed.toLocaleString()} Search Queries usadas`;

                while (currentEndMs >= startMs) {
                    let pageToken = null;
                    let windowCount = 0;
                    let newUniqueInWindow = 0;
                    let lastPageTimestamps = [];
                    let hitCursorCap = false;
                    const currentEndISO = new Date(currentEndMs).toISOString();

                    while (true) {
                        let url = `${BACKEND_URL}/api/channel/search-ids?channel_id=${encodeURIComponent(AppState.currentChannelId)}`
                            + `&published_after=${encodeURIComponent(startISO)}`
                            + `&published_before=${encodeURIComponent(currentEndISO)}`;
                        if (pageToken) {
                            url += `&page_token=${encodeURIComponent(pageToken)}`;
                        }

                        const response = await fetch(url);
                        if (!response.ok) {
                            const errData = await response.json();
                            throw new Error(errData.detail || 'Falha na busca histórica de vídeos do canal.');
                        }

                        const payload = await response.json();
                        searchQueriesUsed++;
                        runQuotaSpent += payload.quota.operation_cost;
                        AppState.sessionQuotaSpent += payload.quota.operation_cost;
                        updateQuotaUI();

                        const pageItems = payload.data || [];
                        windowCount += pageItems.length;
                        const pageTimestamps = [];

                        for (const rawItem of pageItems) {
                            const vid = typeof rawItem === 'string' ? rawItem : rawItem.video_id;
                            const pubStr = typeof rawItem === 'string' ? '' : (rawItem.published_at || '');
                            const pubMs = pubStr ? Date.parse(pubStr) : NaN;

                            if (!isNaN(pubMs)) {
                                pageTimestamps.push(pubMs);
                            }

                            if (vid) {
                                rangeVideoIds.add(vid);
                                if (!isNaN(pubMs)) {
                                    if (rangeMinMs === null || pubMs < rangeMinMs) rangeMinMs = pubMs;
                                    if (rangeMaxMs === null || pubMs > rangeMaxMs) rangeMaxMs = pubMs;
                                }
                                if (!seenVideoIds.has(vid)) {
                                    seenVideoIds.add(vid);
                                    pendingVideoIds.push(vid);
                                    matchedCount++;
                                    newUniqueInWindow++;
                                }
                            }
                        }

                        if (pageTimestamps.length > 0) {
                            lastPageTimestamps = pageTimestamps;
                        }

                        await flushPendingVideoDetails(false);

                        DOM.channelVideosStatusText.textContent = `Intervalo ${rIdx + 1}/${ranges.length} · ${matchedCount.toLocaleString()} vídeo(s) encontrado(s) · ${searchQueriesUsed.toLocaleString()} Search Queries usadas`;

                        pageToken = payload.pagination.next_page_token;
                        if (!pageToken || pageItems.length === 0) {
                            break;
                        }
                        if (windowCount >= CURSOR_WINDOW_CAP) {
                            hitCursorCap = true;
                            break;
                        }

                        await new Promise(resolve => setTimeout(resolve, 100));
                    }

                    // Mediana das datas da última página para proteger o cursor contra outliers fora de ordem
                    let cursorCandidateMs = null;
                    if (lastPageTimestamps.length > 0) {
                        const sortedTs = [...lastPageTimestamps].sort((a, b) => a - b);
                        cursorCandidateMs = sortedTs[Math.floor(sortedTs.length / 2)];
                    }

                    const shouldProbeSilentCutoff = Boolean(
                        !hitCursorCap &&
                        windowCount >= 50 &&
                        newUniqueInWindow > 0 &&
                        cursorCandidateMs !== null &&
                        (cursorCandidateMs - startMs) > SILENT_CUTOFF_GAP_MS
                    );

                    if (!hitCursorCap && !shouldProbeSilentCutoff) {
                        break;
                    }
                    if (newUniqueInWindow === 0) {
                        break;
                    }

                    // Trava anti-loop: só avança o cursor se cursorCandidateMs for estritamente anterior a currentEndMs
                    if (cursorCandidateMs === null || cursorCandidateMs >= currentEndMs) {
                        if (hitCursorCap) cursorLoopWarning = true;
                        break;
                    }
                    if (cursorCandidateMs <= startMs) {
                        break;
                    }

                    const nextEndMs = cursorCandidateMs + 1000;
                    if (nextEndMs >= currentEndMs) {
                        if (hitCursorCap) cursorLoopWarning = true;
                        break;
                    }

                    currentEndMs = nextEndMs;
                    await new Promise(resolve => setTimeout(resolve, 100));
                }

                rangeSummaries.push({
                    index: rIdx + 1,
                    start: r.start,
                    end: r.end,
                    count: rangeVideoIds.size,
                    oldestMs: rangeMinMs,
                    newestMs: rangeMaxMs
                });

                const donePct = Math.round(((rIdx + 1) / ranges.length) * 100);
                DOM.channelVideosProgressFill.style.width = `${donePct}%`;
                DOM.channelVideosProgressPercentage.textContent = `${donePct}%`;
            }

            await flushPendingVideoDetails(true);
            AppState.channelVideos.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
            renderChannelVideosPage(1);
            showChannelVideosAuditSummary(rangeSummaries);

            DOM.channelVideosProgressFill.style.width = '100%';
            DOM.channelVideosProgressPercentage.textContent = '100%';

            if (cursorLoopWarning) {
                if (DOM.channelVideosTruncationWarning && DOM.channelVideosTruncationWarningText) {
                    const isEn = AppState.language === 'en';
                    DOM.channelVideosTruncationWarningText.innerHTML = isEn
                        ? '<strong>Cursor stopped (anti-loop guard):</strong> Over 200 videos were returned without advancing the oldest timestamp. Partial results for that interval were kept.'
                        : '<strong>Cursor encerrado (trava anti-loop):</strong> Mais de 200 vídeos foram retornados sem avanço do timestamp mais antigo. Os resultados parciais desse intervalo foram mantidos.';
                    DOM.channelVideosTruncationWarning.style.display = 'flex';
                }
                DOM.channelVideosStatusText.textContent = `Coleta histórica finalizada com aviso: ${AppState.channelVideos.length.toLocaleString()} vídeo(s) · ${searchQueriesUsed.toLocaleString()} Search Queries (${runQuotaSpent.toLocaleString()} unidades).`;
            } else {
                DOM.channelVideosStatusText.textContent = `Coleta histórica concluída! ${AppState.channelVideos.length.toLocaleString()} vídeo(s) em ${ranges.length} intervalo(s) · ${searchQueriesUsed.toLocaleString()} Search Queries (${runQuotaSpent.toLocaleString()} unidades de cota).`;
            }

            DOM.channelVideosCountTitle.textContent = `Vídeos Listados (${AppState.channelVideos.length})`;
            DOM.channelVideosResultsWrapper.style.display = 'block';

            DOM.channelCommentsExtractionPanel.style.display = 'block';
            DOM.btnStartChannelCommentsExtraction.disabled = false;
            DOM.btnStartChannelCommentsExtraction.title = "";
            updateChannelVideosScopeUI();
            calculateChannelCommentsEstimatedCost();
            return;
        }

        while (hasMore) {
            if (scope === 'date') {
                // Varredura leve (1 unidade/50 itens) — só busca videos.list quando o buffer atingir 50 IDs válidos
                let url = `${BACKEND_URL}/api/channel/playlist-items?playlist_id=${encodeURIComponent(playlistId)}`;
                if (nextPageToken) {
                    url += `&page_token=${encodeURIComponent(nextPageToken)}`;
                }

                const response = await fetch(url);

                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || 'Falha ao listar itens da playlist do canal.');
                }

                const payload = await response.json();
                runQuotaSpent += payload.quota.operation_cost;
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                const pageItems = payload.data || [];
                inspectedCount += pageItems.length;

                for (const item of pageItems) {
                    const publishDate = new Date(item.published_at);
                    if (!isNaN(publishDate.getTime())) {
                        if (!oldestDateSeen || publishDate < oldestDateSeen) {
                            oldestDateSeen = publishDate;
                        }
                        if (videoMatchesAnyDateRange(publishDate, ranges) && !seenVideoIds.has(item.video_id)) {
                            seenVideoIds.add(item.video_id);
                            pendingVideoIds.push(item.video_id);
                            matchedCount++;
                        }
                    }
                }

                await flushPendingVideoDetails(false);

                // Como a playlist de uploads vem dos mais recentes para os mais antigos,
                // se houver menor Data Inicial (earliestStart) e toda a página já for anterior a ela, encerra a paginação.
                if (earliestStart && pageItems.length > 0 && pageItems.every(item => {
                    const d = new Date(item.published_at);
                    return !isNaN(d.getTime()) && d < earliestStart;
                })) {
                    stoppedEarlyByDate = true;
                    hasMore = false;
                }

                nextPageToken = payload.pagination.next_page_token;

                const progressPercent = stoppedEarlyByDate
                    ? 100
                    : (totalVideos > 0 ? Math.min(Math.round((inspectedCount / totalVideos) * 100), 100) : 100);

                DOM.channelVideosProgressFill.style.width = `${progressPercent}%`;
                DOM.channelVideosProgressPercentage.textContent = `${progressPercent}%`;
                DOM.channelVideosStatusText.textContent = `Verificados ${inspectedCount.toLocaleString()} vídeos (${matchedCount} no(s) intervalo(s) selecionado(s))...`;

                if (!nextPageToken || pageItems.length === 0) {
                    hasMore = false;
                }
            } else {
                let url = `${BACKEND_URL}/api/channel/videos?playlist_id=${encodeURIComponent(playlistId)}`;
                if (nextPageToken) {
                    url += `&page_token=${encodeURIComponent(nextPageToken)}`;
                }

                const response = await fetch(url);

                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || 'Falha ao obter vídeos do canal.');
                }

                const payload = await response.json();

                // Incrementa cota gasta
                runQuotaSpent += payload.quota.operation_cost;
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                const newVideos = payload.data || [];
                inspectedCount += newVideos.length;
                allFetchedInThisRun.push(...newVideos);

                AppState.channelVideos = [...AppState.channelVideos, ...newVideos];
                if (AppState.channelVideosCurrentPage === 1 && DOM.channelVideosTbody.children.length < AppState.channelVideosPageSize) {
                    renderChannelVideosPage(1);
                }

                nextPageToken = payload.pagination.next_page_token;

                const progressPercent = totalVideos > 0 ? Math.min(Math.round((inspectedCount / totalVideos) * 100), 100) : 100;
                DOM.channelVideosProgressFill.style.width = `${progressPercent}%`;
                DOM.channelVideosProgressPercentage.textContent = `${progressPercent}%`;
                DOM.channelVideosStatusText.textContent = `Coletados ${AppState.channelVideos.length} de ${totalVideos} vídeos...`;

                if (!nextPageToken || newVideos.length === 0) {
                    hasMore = false;
                }
            }

            // Pequeno delay
            if (hasMore) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }

        // Descarrega IDs restantes no buffer (< 50)
        if (scope === 'date') {
            await flushPendingVideoDetails(true);
        }

        // Se percorreu até o final da playlist sem filtro de data, salva todos os vídeos em cache
        if (scope === 'all' && allFetchedInThisRun.length > 0) {
            AppState.allChannelVideos = allFetchedInThisRun;
        }

        renderChannelVideosPage(1);
        DOM.channelVideosProgressFill.style.width = '100%';
        DOM.channelVideosProgressPercentage.textContent = '100%';

        // Verifica se a paginação por data terminou antes de cruzar a menor Data Inicial
        const endedBeforeEarliestStart = Boolean(
            scope === 'date' &&
            earliestStart &&
            !stoppedEarlyByDate &&
            (!oldestDateSeen || oldestDateSeen >= earliestStart)
        );

        if (scope === 'date') {
            if (endedBeforeEarliestStart) {
                showChannelVideosTruncationWarning(inspectedCount, oldestDateSeen, earliestStart);
                const oldestLabel = oldestDateSeen ? oldestDateSeen.toLocaleDateString('pt-BR') : 'N/A';
                DOM.channelVideosStatusText.textContent = `Coleta finalizada com aviso: ${AppState.channelVideos.length} vídeo(s) encontrado(s) em ${inspectedCount.toLocaleString()} percorrido(s) (mais antigo alcançado: ${oldestLabel}).`;
            } else {
                DOM.channelVideosStatusText.textContent = `Coleta concluída! ${AppState.channelVideos.length} vídeo(s) encontrado(s) em ${inspectedCount.toLocaleString()} vídeo(s) verificado(s).`;
            }
        } else {
            DOM.channelVideosStatusText.textContent = `Coleta concluída! Total de ${AppState.channelVideos.length} vídeos.`;
        }
        DOM.channelVideosCountTitle.textContent = `Vídeos Listados (${AppState.channelVideos.length})`;
        DOM.channelVideosResultsWrapper.style.display = 'block';

        // Habilita e exibe o painel de comentários do canal
        DOM.channelCommentsExtractionPanel.style.display = 'block';
        DOM.btnStartChannelCommentsExtraction.disabled = false;
        DOM.btnStartChannelCommentsExtraction.title = "";
        updateChannelVideosScopeUI();
        calculateChannelCommentsEstimatedCost();
    } catch (err) {
        alert(`Erro na extração de vídeos: ${err.message}`);
        DOM.channelVideosStatusText.textContent = 'Extração interrompida devido a erro.';
    } finally {
        AppState.isExtractingChannelVideos = false;
        DOM.btnStartChannelVideosExtraction.disabled = false;
        updateChannelVideosScopeUI();
    }
}

/**
 * Renderiza uma página da tabela de vídeos do canal (50 por página) mantendo todos os dados em AppState.channelVideos.
 */
function renderChannelVideosPage(page = 1) {
    const total = AppState.channelVideos.length;
    const pageSize = AppState.channelVideosPageSize || 50;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    AppState.channelVideosCurrentPage = safePage;

    DOM.channelVideosTbody.innerHTML = '';

    if (total === 0) {
        if (DOM.channelVideosPagination) {
            DOM.channelVideosPagination.style.display = 'none';
        }
        return;
    }

    const startIdx = (safePage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, total);
    const slice = AppState.channelVideos.slice(startIdx, endIdx);

    const fragment = document.createDocumentFragment();
    slice.forEach(video => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <img src="${video.thumbnail_url}" alt="Thumbnail" class="video-thumbnail">
            </td>
            <td>
                <div class="video-title-td" title="${video.title}">
                    <a href="https://www.youtube.com/watch?v=${video.video_id}" target="_blank" rel="noopener noreferrer" style="color: var(--text-primary); text-decoration: none; display: inline-flex; align-items: center; gap: 6px; font-weight: 500;">
                        ${video.title} <i class="fa-solid fa-up-right-from-square" style="font-size: 10px; color: var(--text-muted)"></i>
                    </a>
                </div>
            </td>
            <td>
                <div class="video-views-td">
                    <i class="fa-solid fa-eye" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${video.view_count ? video.view_count.toLocaleString() : '0'}
                </div>
            </td>
            <td>
                <div><i class="fa-solid fa-thumbs-up" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${video.like_count ? video.like_count.toLocaleString() : '0'}</div>
            </td>
            <td>
                <div><i class="fa-solid fa-comment" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${video.comment_count ? video.comment_count.toLocaleString() : '0'}</div>
            </td>
            <td>
                <div>${new Date(video.published_at).toLocaleDateString()}</div>
            </td>
            <td>
                <div>${formatDuration(video.duration)}</div>
            </td>
        `;
        fragment.appendChild(tr);
    });
    DOM.channelVideosTbody.appendChild(fragment);

    if (DOM.channelVideosPagination) {
        const isEn = AppState.language === 'en';
        DOM.channelVideosPagination.style.display = 'flex';
        if (DOM.channelVideosPaginationInfo) {
            DOM.channelVideosPaginationInfo.textContent = isEn
                ? `Showing ${startIdx + 1}–${endIdx} of ${total.toLocaleString()} videos`
                : `Mostrando ${startIdx + 1}–${endIdx} de ${total.toLocaleString()} vídeos`;
        }
        if (DOM.channelVideosPageIndicator) {
            DOM.channelVideosPageIndicator.textContent = `${safePage} / ${totalPages}`;
        }
        if (DOM.btnChannelVideosPrev) {
            DOM.btnChannelVideosPrev.disabled = safePage <= 1;
        }
        if (DOM.btnChannelVideosNext) {
            DOM.btnChannelVideosNext.disabled = safePage >= totalPages;
        }
    }
}

/**
 * Compatibilidade: adiciona lote e atualiza a página atual da tabela.
 */
function renderChannelVideosBatch(videos) {
    renderChannelVideosPage(AppState.channelVideosCurrentPage || 1);
}

/**
 * Dispara o download da lista de vídeos do canal em formato CSV.
 */
function exportChannelVideosCSV() {
    if (!AppState.channelVideos || AppState.channelVideos.length === 0) {
        alert('Não há dados para exportar.');
        return;
    }
    const channelName = DOM.channelTitleDisplay.textContent.trim().replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const filename = `qualitube_videos_${channelName}_${Date.now()}.csv`;
    ExportUtils.downloadChannelVideosCSV(AppState.channelVideos, filename);
}

/**
 * Auxiliar para formatar duração ISO 8601 do YouTube.
 */
function formatDuration(isoDuration) {
    if (!isoDuration) return 'N/A';
    const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return isoDuration;
    const hours = parseInt(match[1]) || 0;
    const minutes = parseInt(match[2]) || 0;
    const seconds = parseInt(match[3]) || 0;
    
    if (hours > 0) {
        return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${seconds}s`;
    } else {
        return `${seconds}s`;
    }
}

// ----------------- MÓDULO 6: EXTRAÇÃO DE COMENTÁRIOS DE VÍDEOS DO CANAL -----------------

/**
 * Controla a exibição dos campos de data dependendo do escopo selecionado.
 */
function handleChannelCommentsScopeChange() {
    const scope = DOM.channelCommentsScope.value;
    if (scope === 'date') {
        DOM.channelCommentsDatesWrapper.style.display = 'grid';
    } else {
        DOM.channelCommentsDatesWrapper.style.display = 'none';
    }
    calculateChannelCommentsEstimatedCost();
}

/**
 * Retorna os vídeos filtrados por escopo e data.
 */
function getFilteredChannelVideos() {
    const sourceVideos = (AppState.allChannelVideos && AppState.allChannelVideos.length > 0)
        ? AppState.allChannelVideos
        : AppState.channelVideos;

    if (!sourceVideos || sourceVideos.length === 0) {
        return [];
    }

    const scope = DOM.channelCommentsScope.value;
    if (scope === 'all') {
        return sourceVideos;
    }

    const startDateStr = DOM.channelCommentsDateStart.value;
    const endDateStr = DOM.channelCommentsDateEnd.value;

    const start = startDateStr ? new Date(startDateStr + 'T00:00:00') : null;
    const end = endDateStr ? new Date(endDateStr + 'T23:59:59.999') : null;

    return sourceVideos.filter(video => {
        const publishDate = new Date(video.published_at);
        if (start && publishDate < start) return false;
        if (end && publishDate > end) return false;
        return true;
    });
}

/**
 * Calcula a estimativa de cota da API para extração dos comentários.
 */
function calculateChannelCommentsEstimatedCost() {
    let count = 0;
    const scope = DOM.channelCommentsScope.value;
    const isListLoaded = AppState.channelVideos && AppState.channelVideos.length > 0;

    if (isListLoaded) {
        count = getFilteredChannelVideos().length;
    } else {
        count = AppState.currentChannelVideoCount || 0;
    }

    if (count === 0) {
        DOM.channelCommentsEstimatedCost.textContent = '0 unidades';
        DOM.channelCommentsCostBreakdown.textContent = 'Nenhum vídeo localizado no escopo/datas definidas.';
        return;
    }

    const limitStr = DOM.channelCommentsLimit.value;
    const pagesPerVideo = limitStr === 'all' ? 1 : Math.ceil(parseInt(limitStr) / 100);

    if (limitStr === 'all') {
        DOM.channelCommentsEstimatedCost.textContent = `~ ${count} + ? unidades`;
        if (isListLoaded) {
            DOM.channelCommentsCostBreakdown.textContent = `Mapeados ${count} vídeo(s). 1 cota por lote de 100 comentários por vídeo (real desconhecido).`;
        } else {
            DOM.channelCommentsCostBreakdown.textContent = `Mapeamento pendente. Estimativa com base em ${count} vídeo(s) do canal (real desconhecido).`;
        }
        return;
    }

    const totalCost = count * pagesPerVideo;
    DOM.channelCommentsEstimatedCost.textContent = `${totalCost} unidades`;
    
    if (isListLoaded) {
        DOM.channelCommentsCostBreakdown.textContent = `Mapeados ${count} vídeo(s) * ${pagesPerVideo} chamada(s) de comentários por vídeo.`;
    } else {
        if (scope === 'date') {
            DOM.channelCommentsCostBreakdown.textContent = `Custo máximo estimado com base em todos os ${count} vídeos do canal. O custo real será menor, dependendo do número de vídeos no intervalo de datas.`;
        } else {
            DOM.channelCommentsCostBreakdown.textContent = `Mapeamento pendente. Estimativa de ${count} vídeo(s) * ${pagesPerVideo} chamada(s) de comentários por vídeo.`;
        }
    }
}

/**
 * Inicia o fluxo de coleta sequencial de comentários do canal.
 */
async function startChannelCommentsExtractionWorkflow() {
    if (AppState.isExtractingChannelComments) return;
    if (!AppState.currentChannelUploadsPlaylistId) {
        alert('Por favor, faça a análise de um canal primeiro.');
        return;
    }

    DOM.channelCommentsExportWrapper.style.display = 'none';
    AppState.isExtractingChannelComments = true;
    AppState.pauseChannelCommentsRequested = false;

    DOM.btnStartChannelCommentsExtraction.disabled = true;
    DOM.btnPauseChannelCommentsExtraction.style.display = 'flex';
    DOM.btnPauseChannelCommentsExtraction.disabled = false;
    DOM.btnPauseChannelCommentsExtraction.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar Coleta';
    DOM.channelCommentsProgressWrapper.style.display = 'block';

    // Se for uma nova coleta, reinicia a fila
    if (AppState.channelCommentsQueue.length === 0 || 
        AppState.currentChannelCommentsQueueIndex === 0 || 
        AppState.currentChannelCommentsQueueIndex >= AppState.channelCommentsQueue.length) {
        
        DOM.channelCommentsProgressPercentage.textContent = '0%';
        DOM.channelCommentsProgressFill.style.width = '0%';
        DOM.channelCommentsLogConsole.innerHTML = '';
        
        // Passo A: Se a lista de vídeos local estiver vazia, busca em segundo plano primeiro
        if (AppState.channelVideos.length === 0) {
            logChannelCommentsConsole('Obtendo lista de vídeos do canal em segundo plano...', 'info');
            
            const playlistId = AppState.currentChannelUploadsPlaylistId;
            const totalVideos = AppState.currentChannelVideoCount;
            let nextPageToken = null;
            let hasMore = true;

            try {
                while (hasMore && !AppState.pauseChannelCommentsRequested) {
                    let url = `${BACKEND_URL}/api/channel/videos?playlist_id=${playlistId}`;
                    if (nextPageToken) {
                        url += `&page_token=${encodeURIComponent(nextPageToken)}`;
                    }

                    const response = await fetch(url);

                    if (!response.ok) {
                        const errData = await response.json();
                        throw new Error(errData.detail || 'Falha ao obter lista de vídeos do canal.');
                    }

                    const payload = await response.json();
                    
                    // Incrementa cota gasta
                    AppState.sessionQuotaSpent += payload.quota.operation_cost;
                    updateQuotaUI();

                    const newVideos = payload.data || [];
                    AppState.channelVideos = [...AppState.channelVideos, ...newVideos];

                    nextPageToken = payload.pagination.next_page_token;

                    const currentCount = AppState.channelVideos.length;
                    logChannelCommentsConsole(`Mapeados ${currentCount} de ${totalVideos} vídeos do canal...`, 'info');

                    if (!nextPageToken || newVideos.length === 0) {
                        hasMore = false;
                    }

                    await new Promise(resolve => setTimeout(resolve, 100));
                }

                if (AppState.pauseChannelCommentsRequested) {
                    AppState.isExtractingChannelComments = false;
                    DOM.btnPauseChannelCommentsExtraction.style.display = 'none';
                    DOM.btnStartChannelCommentsExtraction.disabled = false;
                    logChannelCommentsConsole('Coleta interrompida durante o mapeamento de vídeos.', 'warning');
                    return;
                }

                logChannelCommentsConsole(`Mapeamento concluído. Total de ${AppState.channelVideos.length} vídeos encontrados.`, 'success');

            } catch (err) {
                alert(`Erro ao mapear vídeos do canal: ${err.message}`);
                logChannelCommentsConsole(`Extração interrompida: ${err.message}`, 'error');
                AppState.isExtractingChannelComments = false;
                DOM.btnPauseChannelCommentsExtraction.style.display = 'none';
                DOM.btnStartChannelCommentsExtraction.disabled = false;
                return;
            }
        }

        const filteredVideos = getFilteredChannelVideos();
        if (filteredVideos.length === 0) {
            alert('Nenhum vídeo localizado no escopo definido para extração de comentários.');
            AppState.isExtractingChannelComments = false;
            DOM.btnPauseChannelCommentsExtraction.style.display = 'none';
            DOM.btnStartChannelCommentsExtraction.disabled = false;
            return;
        }

        AppState.channelCommentsQueue = filteredVideos.map(v => v.video_id);
        AppState.currentChannelCommentsQueueIndex = 0;
        AppState.channelExtractedComments = [];
        AppState.channelCommentsNextPageToken = null;
        AppState.channelCommentsCollectedForCurrentVideo = 0;
        
        logChannelCommentsConsole(`Iniciando extração em lote de comentários para ${AppState.channelCommentsQueue.length} vídeo(s)...`, 'success');
    } else {
        logChannelCommentsConsole(`Retomando extração a partir do vídeo ${AppState.currentChannelCommentsQueueIndex + 1} de ${AppState.channelCommentsQueue.length}...`, 'warning');
    }

    await processChannelCommentsExtractionQueue();
}

/**
 * Processa sequencialmente a fila de coleta de comentários dos vídeos do canal.
 */
async function processChannelCommentsExtractionQueue() {
    const limitStr = DOM.channelCommentsLimit.value;
    const queue = AppState.channelCommentsQueue;

    while (AppState.currentChannelCommentsQueueIndex < queue.length && !AppState.pauseChannelCommentsRequested) {
        const videoId = queue[AppState.currentChannelCommentsQueueIndex];
        const videoData = AppState.channelVideos.find(v => v.video_id === videoId);
        const videoTitle = videoData ? videoData.title : videoId;

        logChannelCommentsConsole(`[Vídeo ${AppState.currentChannelCommentsQueueIndex + 1}/${queue.length}] Extraindo comentários de: "${videoTitle}"...`, 'info');
        let hasMorePages = true;

        while (hasMorePages && !AppState.pauseChannelCommentsRequested) {
            let maxResults = 100;
            if (limitStr !== 'all') {
                const limit = parseInt(limitStr);
                const remaining = limit - AppState.channelCommentsCollectedForCurrentVideo;
                if (remaining <= 0) {
                    hasMorePages = false;
                    break;
                }
                maxResults = Math.min(remaining, 100);
            }

            try {
                let url = `${BACKEND_URL}/api/comments?video_id=${videoId}&max_results=${maxResults}`;
                if (AppState.channelCommentsNextPageToken) {
                    url += `&page_token=${encodeURIComponent(AppState.channelCommentsNextPageToken)}`;
                }

                const response = await fetch(url);

                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || 'Falha ao coletar página de comentários.');
                }

                const payload = await response.json();

                // Contabilidade de Cota
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                // Acumula os comentários
                AppState.channelExtractedComments = [...AppState.channelExtractedComments, ...payload.data];
                AppState.channelCommentsCollectedForCurrentVideo += payload.data.length;
                AppState.channelCommentsNextPageToken = payload.pagination.next_page_token;

                logChannelCommentsConsole(`Coletados +${payload.data.length} comentários (Total para este vídeo: ${AppState.channelCommentsCollectedForCurrentVideo}).`, 'info');

                if (!AppState.channelCommentsNextPageToken) {
                    hasMorePages = false;
                }

                // Micro delay de 100ms
                await new Promise(resolve => setTimeout(resolve, 100));

            } catch (err) {
                logChannelCommentsConsole(`Erro ao coletar do vídeo: ${err.message}`, 'error');
                hasMorePages = false; // Avança para o próximo
            }
        }

        if (AppState.pauseChannelCommentsRequested) {
            break;
        }

        logChannelCommentsConsole(`Concluído vídeo: "${videoTitle}" (Total extraído: ${AppState.channelCommentsCollectedForCurrentVideo}).`, 'success');
        AppState.currentChannelCommentsQueueIndex++;
        AppState.channelCommentsNextPageToken = null;
        AppState.channelCommentsCollectedForCurrentVideo = 0;

        // Atualiza progresso geral na UI
        const percent = Math.round((AppState.currentChannelCommentsQueueIndex / queue.length) * 100);
        DOM.channelCommentsProgressPercentage.textContent = `${percent}%`;
        DOM.channelCommentsProgressFill.style.width = `${percent}%`;
        DOM.channelCommentsStatusText.textContent = `Processados ${AppState.currentChannelCommentsQueueIndex} de ${queue.length} vídeos...`;
    }

    AppState.isExtractingChannelComments = false;
    DOM.btnPauseChannelCommentsExtraction.style.display = 'none';
    DOM.btnStartChannelCommentsExtraction.disabled = false;

    if (AppState.pauseChannelCommentsRequested) {
        logChannelCommentsConsole('Coleta pausada pelo pesquisador. O progresso foi preservado.', 'warning');
    } else {
        logChannelCommentsConsole(`Coleta completa finalizada! Total de ${AppState.channelExtractedComments.length} comentário(s) de ${queue.length} vídeo(s).`, 'success');
        showChannelCommentsExportModule();
    }
}

/**
 * Solicita a pausa na extração de comentários do canal.
 */
function pauseChannelCommentsExtractionWorkflow() {
    AppState.pauseChannelCommentsRequested = true;
    DOM.btnPauseChannelCommentsExtraction.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pausando...';
    DOM.btnPauseChannelCommentsExtraction.disabled = true;
}

/**
 * Exibe o painel de exportação para os comentários coletados.
 */
function showChannelCommentsExportModule() {
    DOM.channelCommentsCountTitle.textContent = `Comentários Coletados (${AppState.channelExtractedComments.length.toLocaleString()})`;
    DOM.channelCommentsExportWrapper.style.display = 'block';
    DOM.channelCommentsExportWrapper.scrollIntoView({ behavior: 'smooth' });
}

/**
 * Grava e envia logs na console de comentários do canal.
 */
function logChannelCommentsConsole(message, type = 'info') {
    const time = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span style="color: var(--text-muted)">[${time}]</span> ${message}`;
    DOM.channelCommentsLogConsole.appendChild(entry);
    DOM.channelCommentsLogConsole.scrollTop = DOM.channelCommentsLogConsole.scrollHeight;
}

/**
 * Exporta os comentários coletados do canal em formato CSV.
 */
function exportChannelCommentsCSV() {
    if (!AppState.channelExtractedComments || AppState.channelExtractedComments.length === 0) {
        alert('Não há dados para exportar.');
        return;
    }
    const channelName = DOM.channelTitleDisplay.textContent.trim().replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const filename = `qualitube_comentarios_canal_${channelName}_${Date.now()}.csv`;
    ExportUtils.downloadCommentsCSV(AppState.channelExtractedComments, filename);
}

/**
 * Exporta a rede de interação de comentários do canal em formato GEXF.
 */
function exportChannelCommentsGEXF() {
    if (!AppState.channelExtractedComments || AppState.channelExtractedComments.length === 0) {
        alert('Não há dados para exportar.');
        return;
    }
    const channelName = DOM.channelTitleDisplay.textContent.trim().replace(/[^a-z0-9]/gi, '_').toLowerCase();
    const filename = `qualitube_rede_canal_${channelName}_${Date.now()}.gexf`;
    ExportUtils.downloadNetworkGEXF(AppState.channelExtractedComments, AppState.channelVideos, filename);
}

// ----------------- MÓDULO: CANAIS EM LOTE -----------------

/**
 * Escapa caracteres HTML para exibição segura.
 */
function escapeHTML(str) {
    if (!str) return '';
    return str.toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/**
 * Grava e envia logs na console do módulo de lote.
 */
function logBatchChannelsConsole(message, type = 'info') {
    const time = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span style="color: var(--text-muted)">[${time}]</span> ${message}`;
    DOM.batchChannelsLogConsole.appendChild(entry);
    DOM.batchChannelsLogConsole.scrollTop = DOM.batchChannelsLogConsole.scrollHeight;
}

/**
 * Valida e extrai IDs de canal UC... de uma string de entrada.
 * Aceita IDs separados por linha ou vírgula. Ignora entradas inválidas.
 */
function parseChannelIds(rawInput) {
    return rawInput
        .split(/[\n,]+/)
        .map(s => s.trim())
        .filter(s => s.startsWith('UC') && s.length === 24);
}


/**
 * Coleta e renderiza metadados dos canais em lote via endpoint batch.
 * Custo: ⌈N/50⌉ unidades de cota (onde N = número de IDs válidos).
 */
async function performBatchChannelsMetadata() {
    if (AppState.isProcessingBatchChannels) return;

    const channelIds = parseChannelIds(DOM.batchChannelsInput.value);
    if (channelIds.length === 0) {
        alert('Nenhum ID válido encontrado. Os IDs devem começar com UC e ter 24 caracteres.');
        return;
    }

    AppState.isProcessingBatchChannels = true;
    AppState.pauseBatchChannelsRequested = false;
    AppState.batchChannelsResults = [];

    // UI Reset
    DOM.btnBatchChannelsMetadata.disabled = true;
    DOM.btnBatchChannelsVideos.disabled = true;
    DOM.btnBatchChannelsPause.style.display = 'none';

    DOM.batchChannelsProgressWrapper.style.display = 'block';
    DOM.batchChannelsStatusText.textContent = 'Enviando IDs em lote...';
    DOM.batchChannelsProgressPercentage.textContent = '0%';
    DOM.batchChannelsProgressFill.style.width = '0%';

    DOM.batchChannelsLogConsole.innerHTML = '';
    DOM.batchChannelsMetadataTbody.innerHTML = '';
    DOM.batchChannelsMetadataResults.style.display = 'block';
    DOM.batchChannelsVideosResults.style.display = 'none';

    const batchSize = 50;
    const batches = [];
    for (let i = 0; i < channelIds.length; i += batchSize) {
        batches.push(channelIds.slice(i, i + batchSize));
    }

    const totalBatches = batches.length;
    const estimatedCost = totalBatches;
    logBatchChannelsConsole(`Iniciando busca de metadados: ${channelIds.length} ID(s) em ${totalBatches} lote(s). Custo estimado: ${estimatedCost} unidade(s) de cota.`, 'success');

    const resolvedMap = new Map(); // channel_id -> ChannelDetailModel

    for (let b = 0; b < totalBatches; b++) {
        const batch = batches[b];
        logBatchChannelsConsole(`[Lote ${b + 1}/${totalBatches}] Buscando ${batch.length} canal(is) em uma única chamada...`, 'info');
        DOM.batchChannelsStatusText.textContent = `Buscando lote ${b + 1} de ${totalBatches}...`;

        try {
            const response = await fetch(`${BACKEND_URL}/api/channels/batch`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ channel_ids: batch })
            });

            if (response.ok) {
                const payload = await response.json();
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                payload.data.forEach(c => resolvedMap.set(c.channel_id, c));
                logBatchChannelsConsole(`Lote ${b + 1} concluído: ${payload.data.length} canal(is) encontrado(s) de ${batch.length} solicitado(s).`, 'success');
            } else {
                const err = await response.json();
                logBatchChannelsConsole(`Erro no lote ${b + 1}: ${err.detail || 'Falha desconhecida'}`, 'error');
            }
        } catch (err) {
            logBatchChannelsConsole(`Erro de rede no lote ${b + 1}: ${err.message}`, 'error');
        }

        const pct = Math.round(((b + 1) / totalBatches) * 100);
        DOM.batchChannelsProgressPercentage.textContent = `${pct}%`;
        DOM.batchChannelsProgressFill.style.width = `${pct}%`;
    }

    // Montar resultado final cruzando IDs solicitados com os encontrados
    channelIds.forEach(cid => {
        if (resolvedMap.has(cid)) {
            const c = resolvedMap.get(cid);
            const row = {
                canal_pesquisado: cid,
                title: c.title,
                custom_url: c.custom_url || '',
                channel_id: c.channel_id,
                description: c.description || '',
                subscriber_count: c.subscriber_count,
                video_count: c.video_count,
                view_count: c.view_count,
                thumbnail_url: c.thumbnail_url,
                status: 'Sucesso'
            };
            AppState.batchChannelsResults.push(row);
            appendBatchChannelsMetadataRow(row);
        } else {
            const row = {
                canal_pesquisado: cid,
                title: '',
                custom_url: '',
                channel_id: cid,
                description: '',
                subscriber_count: 0,
                video_count: 0,
                view_count: 0,
                thumbnail_url: '',
                status: 'Não encontrado'
            };
            AppState.batchChannelsResults.push(row);
            appendBatchChannelsMetadataRow(row);
            logBatchChannelsConsole(`ID não encontrado: ${cid}`, 'error');
        }
    });

    AppState.isProcessingBatchChannels = false;
    DOM.btnBatchChannelsMetadata.disabled = false;
    DOM.btnBatchChannelsVideos.disabled = false;

    DOM.batchChannelsMetadataTitle.textContent = `Metadados dos Canais (${AppState.batchChannelsResults.length})`;
    DOM.batchChannelsStatusText.textContent = 'Concluído!';
    logBatchChannelsConsole(`Busca em lote concluída! ${resolvedMap.size} de ${channelIds.length} canal(is) encontrado(s).`, 'success');
}


/**
 * Renderiza uma linha de metadados de canal na tabela correspondente.
 */
function appendBatchChannelsMetadataRow(c) {
    const tr = document.createElement('tr');
    
    let avatarHtml = '';
    if (c.thumbnail_url) {
        avatarHtml = `<img src="${c.thumbnail_url}" alt="Avatar" class="video-thumbnail" style="width: 36px; height: 36px; border-radius: 50%; border: var(--border-width) solid var(--border-color); object-fit: cover;">`;
    } else {
        avatarHtml = `<div style="width: 36px; height: 36px; border-radius: 50%; background-color: var(--secondary); display: flex; align-items: center; justify-content: center; border: var(--border-width) solid var(--border-color);"><i class="fa-solid fa-user" style="font-size: 14px; color: var(--text-secondary);"></i></div>`;
    }

    let statusStyle = '';
    if (c.status === 'Sucesso') {
        statusStyle = 'background-color: var(--bg-success); color: var(--text-success); padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 500; display: inline-block;';
    } else {
        statusStyle = 'background-color: var(--bg-error); color: var(--text-error); padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 500; display: inline-block;';
    }

    tr.innerHTML = `
        <td style="vertical-align: middle;">${avatarHtml}</td>
        <td style="vertical-align: middle; font-weight: 500;">${escapeHTML(c.canal_pesquisado)}</td>
        <td style="vertical-align: middle;">${c.title ? escapeHTML(c.title) : '-'}</td>
        <td style="vertical-align: middle;">
            ${c.channel_id ? `
                <div style="display: flex; flex-direction: column; gap: 2px;">
                    <span style="font-size: 12px; font-weight: 500; color: var(--text-primary);">${c.custom_url || ''}</span>
                    <span style="font-size: 10px; color: var(--text-secondary);">${c.channel_id}</span>
                </div>
            ` : '-'}
        </td>
        <td style="vertical-align: middle;">${c.status === 'Sucesso' && c.subscriber_count !== null && c.subscriber_count !== undefined ? c.subscriber_count.toLocaleString() : '-'}</td>
        <td style="vertical-align: middle;">${c.status === 'Sucesso' && c.video_count !== null && c.video_count !== undefined ? c.video_count.toLocaleString() : '-'}</td>
        <td style="vertical-align: middle;">${c.status === 'Sucesso' && c.view_count !== null && c.view_count !== undefined ? c.view_count.toLocaleString() : '-'}</td>
        <td style="vertical-align: middle;"><span style="${statusStyle}">${c.status}</span></td>
    `;
    DOM.batchChannelsMetadataTbody.appendChild(tr);
}

/**
 * Coleta e renderiza vídeos de todos os canais informados em lote.
 */
async function performBatchChannelsVideos() {
    if (AppState.isProcessingBatchChannels) return;

    const channelIds = parseChannelIds(DOM.batchChannelsInput.value);
    if (channelIds.length === 0) {
        alert('Nenhum ID válido encontrado. Os IDs devem começar com UC e ter 24 caracteres.');
        return;
    }

    AppState.isProcessingBatchChannels = true;
    AppState.batchChannelsVideos = [];

    // UI Reset
    DOM.btnBatchChannelsMetadata.disabled = true;
    DOM.btnBatchChannelsVideos.disabled = true;
    DOM.btnBatchChannelsPause.style.display = 'none';

    DOM.batchChannelsProgressWrapper.style.display = 'block';
    DOM.batchChannelsStatusText.textContent = 'Resolvendo canais em lote...';
    DOM.batchChannelsProgressPercentage.textContent = '0%';
    DOM.batchChannelsProgressFill.style.width = '0%';

    DOM.batchChannelsLogConsole.innerHTML = '';
    logBatchChannelsConsole(`Iniciando coleta paralela de vídeos para ${channelIds.length} canal(is).`, 'success');

    DOM.batchChannelsVideosTbody.innerHTML = '';
    DOM.batchChannelsVideosResults.style.display = 'block';
    DOM.batchChannelsMetadataResults.style.display = 'none';

    // --- FASE 1: Resolver todos os canais via batch endpoint ---
    const batchSize = 50;
    const batches = [];
    for (let i = 0; i < channelIds.length; i += batchSize) {
        batches.push(channelIds.slice(i, i + batchSize));
    }

    const channelDetailsMap = new Map();
    logBatchChannelsConsole(`Fase 1: Resolvendo ${channelIds.length} ID(s) em ${batches.length} lote(s) (custo: ${batches.length} cota(s))...`, 'info');

    for (let b = 0; b < batches.length; b++) {
        try {
            const response = await fetch(`${BACKEND_URL}/api/channels/batch`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ channel_ids: batches[b] })
            });
            if (response.ok) {
                const payload = await response.json();
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();
                payload.data.forEach(c => channelDetailsMap.set(c.channel_id, c));
                logBatchChannelsConsole(`Lote ${b + 1}/${batches.length}: ${payload.data.length} canal(is) resolvido(s).`, 'success');
            } else {
                const err = await response.json();
                logBatchChannelsConsole(`Erro no lote ${b + 1}: ${err.detail || 'Falha desconhecida'}`, 'error');
            }
        } catch (err) {
            logBatchChannelsConsole(`Erro de rede no lote ${b + 1}: ${err.message}`, 'error');
        }
        const pct = Math.round(((b + 1) / batches.length) * 25);
        DOM.batchChannelsProgressPercentage.textContent = `${pct}%`;
        DOM.batchChannelsProgressFill.style.width = `${pct}%`;
    }

    // Marcar canais não encontrados
    channelIds.forEach(cid => {
        if (!channelDetailsMap.has(cid)) {
            appendBatchChannelsVideoRow({ channel_title: `${cid} (Não encontrado)`, channel_id: cid, is_not_found: true });
            logBatchChannelsConsole(`ID não encontrado: ${cid}`, 'error');
        }
    });

    const resolvedChannels = Array.from(channelDetailsMap.values());
    const totalChannels = resolvedChannels.length;

    if (totalChannels === 0) {
        finalizeBatchVideosUI(0);
        return;
    }

    // --- FASE 2: Buscar vídeos de TODOS os canais em paralelo ---
    logBatchChannelsConsole(`Fase 2: Buscando vídeos de ${totalChannels} canal(is) em PARALELO...`, 'success');
    DOM.batchChannelsStatusText.textContent = `Coletando vídeos de ${totalChannels} canal(is) em paralelo...`;

    let channelsDone = 0;
    const allChannelResults = []; // { channelDetails, videos }[]

    /**
     * Busca todas as páginas de vídeos de um único canal sequencialmente.
     * Retorna um array com todos os vídeos coletados.
     */
    async function fetchAllVideosForChannel(channelDetails) {
        const playlistId = channelDetails.uploads_playlist_id;
        const totalVideos = channelDetails.video_count;
        let nextPageToken = null;
        let collectedVideos = [];

        while (true) {
            try {
                let url = `${BACKEND_URL}/api/channel/videos?playlist_id=${playlistId}`;
                if (nextPageToken) url += `&page_token=${encodeURIComponent(nextPageToken)}`;

                const response = await fetch(url);

                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || 'Falha ao buscar vídeos.');
                }

                const payload = await response.json();

                // Atualiza cota (JavaScript é single-threaded; += é seguro aqui)
                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                const pageVideos = payload.data || [];
                pageVideos.forEach(v => {
                    v.channel_title = channelDetails.title;
                    v.channel_id = channelDetails.channel_id;
                });
                collectedVideos.push(...pageVideos);

                nextPageToken = payload.pagination.next_page_token;
                if (!nextPageToken || pageVideos.length === 0) break;

            } catch (err) {
                logBatchChannelsConsole(`Erro em "${channelDetails.title}": ${err.message}`, 'error');
                break;
            }
        }

        // Atualizar progresso conforme cada canal termina
        channelsDone++;
        logBatchChannelsConsole(`✓ "${channelDetails.title}": ${collectedVideos.length} / ${totalVideos} vídeo(s) coletado(s).`, 'success');
        const pct = 25 + Math.round((channelsDone / totalChannels) * 75);
        DOM.batchChannelsProgressPercentage.textContent = `${pct}%`;
        DOM.batchChannelsProgressFill.style.width = `${pct}%`;
        DOM.batchChannelsStatusText.textContent = `${channelsDone} de ${totalChannels} canal(is) concluído(s)...`;

        return collectedVideos;
    }

    // Dispara todas as buscas de canal em paralelo
    const channelPromises = resolvedChannels.map(ch =>
        fetchAllVideosForChannel(ch).then(videos => ({ channelDetails: ch, videos }))
    );
    const settled = await Promise.allSettled(channelPromises);

    // Montar resultado final respeitando a ordem de entrada
    const videosByChannelId = new Map();
    settled.forEach(result => {
        if (result.status === 'fulfilled') {
            const { channelDetails, videos } = result.value;
            videosByChannelId.set(channelDetails.channel_id, { channelDetails, videos });
        }
    });

    // Renderizar na tabela respeitando a ordem original dos canais
    resolvedChannels.forEach(ch => {
        const entry = videosByChannelId.get(ch.channel_id);
        if (entry) {
            entry.videos.forEach(v => {
                AppState.batchChannelsVideos.push(v);
                appendBatchChannelsVideoRow(v);
            });
        }
    });

    finalizeBatchVideosUI(resolvedChannels.length);
}

function finalizeBatchVideosUI(processedCount) {
    AppState.isProcessingBatchChannels = false;
    DOM.btnBatchChannelsMetadata.disabled = false;
    DOM.btnBatchChannelsVideos.disabled = false;
    DOM.btnBatchChannelsPause.style.display = 'none';

    DOM.batchChannelsVideosTitle.textContent = `Vídeos Consolidados (${AppState.batchChannelsVideos.length})`;
    DOM.batchChannelsStatusText.textContent = 'Concluído!';
    DOM.batchChannelsProgressPercentage.textContent = '100%';
    DOM.batchChannelsProgressFill.style.width = '100%';
    logBatchChannelsConsole(`Coleta paralela concluída! ${AppState.batchChannelsVideos.length} vídeo(s) de ${processedCount} canal(is).`, 'success');
}


/**
 * Renderiza uma linha de vídeo na tabela combinada de canais em lote.
 */
function appendBatchChannelsVideoRow(v) {
    const tr = document.createElement('tr');
    
    if (v.is_not_found) {
        const statusStyle = 'background-color: var(--bg-error); color: var(--text-error); padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: 500; display: inline-block;';
        tr.innerHTML = `
            <td style="vertical-align: middle; font-weight: 500; color: var(--text-error);">${escapeHTML(v.channel_title)}</td>
            <td style="vertical-align: middle;">-</td>
            <td style="vertical-align: middle;"><span style="${statusStyle}">Não encontrado</span></td>
            <td style="vertical-align: middle;">-</td>
            <td style="vertical-align: middle;">-</td>
            <td style="vertical-align: middle;">-</td>
            <td style="vertical-align: middle;">-</td>
            <td style="vertical-align: middle;">-</td>
        `;
    } else {
        tr.innerHTML = `
            <td style="vertical-align: middle; font-weight: 500;">${escapeHTML(v.channel_title)}</td>
            <td style="vertical-align: middle;">
                <img src="${v.thumbnail_url}" alt="Thumbnail" class="video-thumbnail" style="width: 50px; border-radius: 4px; border: var(--border-width) solid var(--border-color);">
            </td>
            <td style="vertical-align: middle;">
                <div class="video-title-td" title="${v.title}">
                    <a href="https://www.youtube.com/watch?v=${v.video_id}" target="_blank" rel="noopener noreferrer" style="color: var(--text-primary); text-decoration: none; display: inline-flex; align-items: center; gap: 6px; font-weight: 500;">
                        ${v.title} <i class="fa-solid fa-up-right-from-square" style="font-size: 10px; color: var(--text-muted)"></i>
                    </a>
                </div>
            </td>
            <td style="vertical-align: middle;">
                <div class="video-views-td">
                    <i class="fa-solid fa-eye" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${v.view_count ? v.view_count.toLocaleString() : '0'}
                </div>
            </td>
            <td style="vertical-align: middle;">
                <div><i class="fa-solid fa-thumbs-up" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${v.like_count ? v.like_count.toLocaleString() : '0'}</div>
            </td>
            <td style="vertical-align: middle;">
                <div><i class="fa-solid fa-comment" style="margin-right: 4px; font-size: 10px; color: var(--text-secondary);"></i>${v.comment_count ? v.comment_count.toLocaleString() : '0'}</div>
            </td>
            <td style="vertical-align: middle;">
                <div>${new Date(v.published_at).toLocaleDateString()}</div>
            </td>
            <td style="vertical-align: middle;">
                <div>${formatDuration(v.duration)}</div>
            </td>
        `;
    }
    
    DOM.batchChannelsVideosTbody.appendChild(tr);
}

/**
 * Controla a pausa no processamento de lote.
 */
function pauseBatchChannelsWorkflow() {
    AppState.pauseBatchChannelsRequested = true;
    DOM.btnBatchChannelsPause.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pausando...';
    DOM.btnBatchChannelsPause.disabled = true;
}

/**
 * Exporta o CSV de metadados acumulados.
 */
function exportBatchChannelsMetadataCSV() {
    if (!AppState.batchChannelsResults || AppState.batchChannelsResults.length === 0) {
        alert('Não há dados para exportar.');
        return;
    }
    const filename = `qualitube_canais_lote_metadados_${Date.now()}.csv`;
    ExportUtils.downloadBatchChannelsMetadataCSV(AppState.batchChannelsResults, filename);
}

/**
 * Exporta o CSV de vídeos consolidados dos canais.
 */
function exportBatchChannelsVideosCSV() {
    const realVideos = AppState.batchChannelsVideos.filter(v => v.video_id);
    if (realVideos.length === 0) {
        alert('Não há vídeos reais para exportar.');
        return;
    }
    const filename = `qualitube_canais_lote_videos_${Date.now()}.csv`;
    ExportUtils.downloadBatchChannelsVideosCSV(realVideos, filename);
}

// ----------------- MÓDULO: COMENTÁRIOS DE VÍDEOS EM LOTE (POR URL) -----------------

/**
 * Extrai o ID de vídeo de 11 caracteres a partir de uma URL do YouTube ou ID direto.
 */
function extractVideoIdFromInput(token) {
    if (!token) return null;
    const trimmed = token.trim();
    if (!trimmed) return null;

    // 1. Formato watch?v=VIDEO_ID
    const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})(?:[&#]|$)/);
    if (watchMatch) return watchMatch[1];

    // 2. Formato youtu.be/VIDEO_ID
    const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})(?:[?&#/]|$)/);
    if (shortMatch) return shortMatch[1];

    // 3. Formato youtube.com/shorts|live|embed|v/VIDEO_ID
    const pathMatch = trimmed.match(/youtube\.com\/(?:shorts|live|embed|v)\/([a-zA-Z0-9_-]{11})(?:[?&#/]|$)/);
    if (pathMatch) return pathMatch[1];

    // 4. ID direto de 11 caracteres
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
        return trimmed;
    }

    return null;
}

/**
 * Faz o parse de múltiplas URLs/IDs de vídeo colados pelo usuário (um por linha ou separados por vírgula/espaço),
 * retornando uma lista de IDs únicos na ordem de entrada.
 */
function parseBatchVideoUrls(rawInput) {
    if (!rawInput) return [];
    const tokens = rawInput.split(/[\s,;]+/);
    const uniqueIds = new Set();

    tokens.forEach(token => {
        const videoId = extractVideoIdFromInput(token);
        if (videoId) {
            uniqueIds.add(videoId);
        }
    });

    return Array.from(uniqueIds);
}

/**
 * Atualiza o contador de vídeos válidos e a estimativa de cota no módulo Comentários em Lote.
 */
function updateBatchCommentsSummary() {
    if (!DOM.batchCommentsUrlsInput) return;

    const videoIds = parseBatchVideoUrls(DOM.batchCommentsUrlsInput.value);
    const count = videoIds.length;

    if (DOM.batchCommentsVideosCount) {
        DOM.batchCommentsVideosCount.textContent = count;
    }

    if (DOM.btnStartBatchComments) {
        DOM.btnStartBatchComments.disabled = count === 0 || AppState.isExtractingBatchComments;
    }

    if (count === 0) {
        if (DOM.batchCommentsEstimatedCost) DOM.batchCommentsEstimatedCost.textContent = '0 unidades';
        if (DOM.batchCommentsCostBreakdown) DOM.batchCommentsCostBreakdown.textContent = 'Nenhuma URL de vídeo válida informada';
        return;
    }

    const limit = parseInt(DOM.batchCommentsLimit.value) || 100;
    const detailsCost = Math.ceil(count / 50);
    const pagesPerVideo = Math.ceil(limit / 100);
    const commentsCost = count * pagesPerVideo;
    const totalCost = detailsCost + commentsCost;

    if (DOM.batchCommentsEstimatedCost) {
        DOM.batchCommentsEstimatedCost.textContent = `Até ${totalCost} unidades`;
    }
    if (DOM.batchCommentsCostBreakdown) {
        DOM.batchCommentsCostBreakdown.textContent = `${detailsCost} cota(s) de metadados + até ${commentsCost} cota(s) de comentários (${pagesPerVideo} chamada(s) por vídeo para limite de ${limit.toLocaleString()})`;
    }
}

/**
 * Registra mensagens no console de logs do módulo de Comentários em Lote.
 */
function logBatchCommentsConsole(message, type = 'info') {
    if (!DOM.batchCommentsLogConsole) return;
    const time = new Date().toLocaleTimeString();
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span style="color: var(--text-muted)">[${time}]</span> ${message}`;
    DOM.batchCommentsLogConsole.appendChild(entry);
    DOM.batchCommentsLogConsole.scrollTop = DOM.batchCommentsLogConsole.scrollHeight;
}

/**
 * Busca metadados básicos dos vídeos em lotes de 50 para enriquecer os logs e a exportação GEXF.
 */
async function fetchBatchVideosDetails(videoIds) {
    logBatchCommentsConsole(`Coletando metadados de ${videoIds.length} vídeo(s) em lote...`, 'info');
    try {
        const response = await fetch(`${BACKEND_URL}/api/videos/details`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ video_ids: videoIds })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.detail || 'Erro ao carregar metadados dos vídeos.');
        }

        const payload = await response.json();
        AppState.sessionQuotaSpent += payload.quota.operation_cost;
        updateQuotaUI();

        payload.data.forEach(detail => {
            AppState.batchVideosDetails.set(detail.video_id, detail);
        });

        logBatchCommentsConsole(`Metadados carregados para ${payload.data.length} vídeo(s).`, 'success');
    } catch (err) {
        logBatchCommentsConsole(`Aviso ao buscar metadados dos vídeos: ${err.message}. Prosseguindo com a extração de comentários.`, 'warning');
    }
}

/**
 * Inicia ou retoma a extração de comentários de vídeos em lote a partir da lista de URLs.
 */
async function startBatchCommentsExtractionWorkflow() {
    if (AppState.isExtractingBatchComments) return;

    const videoIds = parseBatchVideoUrls(DOM.batchCommentsUrlsInput.value);
    if (videoIds.length === 0) {
        alert('Por favor, cole pelo menos uma URL válida de vídeo do YouTube.');
        return;
    }

    const limitStr = DOM.batchCommentsLimit.value;
    const currentSignature = `${videoIds.join(',')}|${limitStr}`;

    DOM.batchCommentsExportWrapper.style.display = 'none';
    AppState.isExtractingBatchComments = true;
    AppState.pauseBatchCommentsRequested = false;

    DOM.btnStartBatchComments.disabled = true;
    DOM.btnPauseBatchComments.style.display = 'inline-flex';
    DOM.btnPauseBatchComments.disabled = false;
    DOM.btnPauseBatchComments.innerHTML = '<i class="fa-solid fa-pause"></i> Pausar Coleta';
    DOM.batchCommentsProgressWrapper.style.display = 'block';

    const isFreshRun =
        AppState.batchCommentsQueueSignature !== currentSignature ||
        AppState.batchCommentsQueue.length === 0 ||
        AppState.currentBatchCommentsQueueIndex >= AppState.batchCommentsQueue.length;

    if (isFreshRun) {
        AppState.batchCommentsQueueSignature = currentSignature;
        AppState.batchCommentsQueue = videoIds;
        AppState.currentBatchCommentsQueueIndex = 0;
        AppState.batchExtractedComments = [];
        AppState.batchVideosDetails = new Map();
        AppState.batchCommentsNextPageToken = null;
        AppState.batchCommentsCollectedForCurrentVideo = 0;

        DOM.batchCommentsProgressPercentage.textContent = '0%';
        DOM.batchCommentsProgressFill.style.width = '0%';
        DOM.batchCommentsStatusText.textContent = 'Iniciando extração...';
        DOM.batchCommentsLogConsole.innerHTML = '';

        logBatchCommentsConsole(`Iniciando extração de comentários em lote para ${videoIds.length} vídeo(s) (limite: ${parseInt(limitStr).toLocaleString()} comentários/vídeo)...`, 'success');
        await fetchBatchVideosDetails(videoIds);
    } else {
        logBatchCommentsConsole(`Retomando extração a partir do vídeo ${AppState.currentBatchCommentsQueueIndex + 1} de ${AppState.batchCommentsQueue.length}...`, 'warning');
    }

    await processBatchCommentsExtractionQueue();
}

/**
 * Processa sequencialmente a fila de vídeos para extrair até 10, 100 ou 1.000 comentários por vídeo.
 */
async function processBatchCommentsExtractionQueue() {
    const limit = parseInt(DOM.batchCommentsLimit.value) || 100;
    const queue = AppState.batchCommentsQueue;

    while (AppState.currentBatchCommentsQueueIndex < queue.length && !AppState.pauseBatchCommentsRequested) {
        const videoId = queue[AppState.currentBatchCommentsQueueIndex];
        const videoData = AppState.batchVideosDetails.get(videoId);
        const videoTitle = videoData ? videoData.title : `Vídeo (${videoId})`;

        DOM.batchCommentsStatusText.textContent = `Extraindo vídeo ${AppState.currentBatchCommentsQueueIndex + 1} de ${queue.length}...`;
        logBatchCommentsConsole(`[Vídeo ${AppState.currentBatchCommentsQueueIndex + 1}/${queue.length}] Extraindo até ${limit.toLocaleString()} comentários de: "${videoTitle}"...`, 'info');

        let hasMorePages = true;

        while (hasMorePages && !AppState.pauseBatchCommentsRequested) {
            const remaining = limit - AppState.batchCommentsCollectedForCurrentVideo;
            if (remaining <= 0) {
                hasMorePages = false;
                break;
            }

            const maxResults = Math.min(remaining, 100);

            try {
                let url = `${BACKEND_URL}/api/comments?video_id=${encodeURIComponent(videoId)}&max_results=${maxResults}`;
                if (AppState.batchCommentsNextPageToken) {
                    url += `&page_token=${encodeURIComponent(AppState.batchCommentsNextPageToken)}`;
                }

                const response = await fetch(url);
                if (!response.ok) {
                    const errData = await response.json();
                    throw new Error(errData.detail || 'Falha ao coletar página de comentários.');
                }

                const payload = await response.json();

                AppState.sessionQuotaSpent += payload.quota.operation_cost;
                updateQuotaUI();

                const pageComments = (payload.data || []).slice(0, remaining);
                AppState.batchExtractedComments.push(...pageComments);
                AppState.batchCommentsCollectedForCurrentVideo += pageComments.length;
                AppState.batchCommentsNextPageToken = payload.pagination.next_page_token;

                logBatchCommentsConsole(`Coletados +${pageComments.length} comentários (Total deste vídeo: ${AppState.batchCommentsCollectedForCurrentVideo}/${limit}).`, 'info');

                if (!AppState.batchCommentsNextPageToken || AppState.batchCommentsCollectedForCurrentVideo >= limit || pageComments.length === 0) {
                    hasMorePages = false;
                }

                if (hasMorePages) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            } catch (err) {
                logBatchCommentsConsole(`Erro ao coletar comentários de "${videoTitle}": ${err.message}`, 'error');
                hasMorePages = false;
            }
        }

        if (AppState.pauseBatchCommentsRequested) {
            break;
        }

        logBatchCommentsConsole(`Concluído vídeo: "${videoTitle}" (${AppState.batchCommentsCollectedForCurrentVideo} comentário(s) extraído(s)).`, 'success');
        AppState.currentBatchCommentsQueueIndex++;
        AppState.batchCommentsNextPageToken = null;
        AppState.batchCommentsCollectedForCurrentVideo = 0;

        const percent = Math.round((AppState.currentBatchCommentsQueueIndex / queue.length) * 100);
        DOM.batchCommentsProgressPercentage.textContent = `${percent}%`;
        DOM.batchCommentsProgressFill.style.width = `${percent}%`;
    }

    AppState.isExtractingBatchComments = false;
    DOM.btnPauseBatchComments.style.display = 'none';
    updateBatchCommentsSummary();

    if (AppState.pauseBatchCommentsRequested) {
        DOM.batchCommentsStatusText.textContent = 'Coleta pausada.';
        logBatchCommentsConsole('Coleta pausada pelo pesquisador. O progresso atual foi preservado.', 'warning');
    } else if (AppState.batchExtractedComments.length === 0) {
        DOM.batchCommentsStatusText.textContent = 'Finalizado sem comentários.';
        logBatchCommentsConsole(`Processo finalizado, porém nenhum comentário pôde ser extraído dos ${queue.length} vídeo(s). Verifique os erros acima.`, 'warning');
    } else {
        DOM.batchCommentsStatusText.textContent = 'Concluído!';
        logBatchCommentsConsole(`Extração em lote finalizada! Total de ${AppState.batchExtractedComments.length.toLocaleString()} comentário(s) extraídos de ${queue.length} vídeo(s).`, 'success');
        showBatchCommentsExportModule();
    }
}

/**
 * Solicita pausa na extração de comentários em lote.
 */
function pauseBatchCommentsExtractionWorkflow() {
    AppState.pauseBatchCommentsRequested = true;
    DOM.btnPauseBatchComments.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Pausando...';
    DOM.btnPauseBatchComments.disabled = true;
}

/**
 * Exibe a seção de exportação de comentários em lote.
 */
function showBatchCommentsExportModule() {
    DOM.batchCommentsResultsSummary.textContent = `Foram extraídos com sucesso ${AppState.batchExtractedComments.length.toLocaleString()} comentário(s) de ${AppState.batchCommentsQueue.length} vídeo(s) analisado(s).`;
    DOM.batchCommentsExportWrapper.style.display = 'block';
    DOM.batchCommentsExportWrapper.scrollIntoView({ behavior: 'smooth' });
}

/**
 * Exporta os comentários extraídos em lote no formato CSV.
 */
function exportBatchCommentsCSV() {
    if (!AppState.batchExtractedComments || AppState.batchExtractedComments.length === 0) {
        alert('Não há comentários para exportar.');
        return;
    }
    const filename = `qualitube_comentarios_lote_${Date.now()}.csv`;
    ExportUtils.downloadCommentsCSV(AppState.batchExtractedComments, filename);
}

/**
 * Exporta a rede de interação dos comentários extraídos em lote no formato GEXF.
 */
function exportBatchCommentsGEXF() {
    if (!AppState.batchExtractedComments || AppState.batchExtractedComments.length === 0) {
        alert('Não há comentários para exportar.');
        return;
    }
    const videosList = Array.from(AppState.batchVideosDetails.values());
    const filename = `qualitube_rede_lote_${Date.now()}.gexf`;
    ExportUtils.downloadNetworkGEXF(AppState.batchExtractedComments, videosList, filename);
}

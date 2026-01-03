const StageFlowDiagram = ({ stages, onStageClick, selectedStage }) => {
  const stageOrder = [
    'stage_0_input',
    'stage_1_source_dedup',
    'stage_2_similar_dedup',
    'stage_3_prep_dedup',
    'stage_4_semantic_dedup',
    'stage_5_time_filter',
    'stage_6_deletion_filter',
    'stage_6_5_recurring',
    'stage_final'
  ];

  const stageLabels = {
    'stage_0_input': 'Input',
    'stage_1_source_dedup': 'Source Dedup',
    'stage_2_similar_dedup': 'Similar Dedup',
    'stage_3_prep_dedup': 'Prep Dedup',
    'stage_4_semantic_dedup': 'Semantic Dedup',
    'stage_5_time_filter': 'Time Filter',
    'stage_6_deletion_filter': 'Deletion Filter',
    'stage_6_5_recurring': 'Recurring',
    'stage_final': 'Final'
  };

  return (
    <div className="stage-flow">
      {stageOrder.map((stageKey, index) => {
        const stageData = stages?.[stageKey];
        const itemCount = stageData?.total_items || stageData?.items_out || '?';
        const isSelected = selectedStage === stageKey;

        return (
          <div key={stageKey} style={{ display: 'flex', alignItems: 'center' }}>
            <div
              className={`stage-box ${isSelected ? 'selected' : ''}`}
              onClick={() => onStageClick(stageKey)}
            >
              <div className="stage-label">{stageLabels[stageKey]}</div>
              <div className="stage-count">{itemCount}</div>
              {stageData?.timestamp && (
                <div className="stage-time">
                  {new Date(stageData.timestamp).toLocaleTimeString()}
                </div>
              )}
            </div>

            {index < stageOrder.length - 1 && (
              <div className="stage-arrow">→</div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default StageFlowDiagram;

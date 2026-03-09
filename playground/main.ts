import { FloorPlanner } from '../src';

const container = document.getElementById('floor-plan')!;
const planner = new FloorPlanner(container, {
  mode: 'edit',
  snap: { grid: true, endpoint: true, gridSize: 10 },
  selectableTypes: ['sofa', 'table', 'bed', 'chair', 'wardrobe', 'bookshelf', 'cabinet', 'dresser', 'sideboard', 'shelf-unit', 'chest', 'utility-rack'],
});

// Register furniture types
planner.registerFurniture({ id: 'sofa', label: 'Sofa', shape: 'rectangle', defaultWidth: 80, defaultHeight: 35 });
planner.registerFurniture({ id: 'table', label: 'Table', shape: 'rectangle', defaultWidth: 60, defaultHeight: 60 });
planner.registerFurniture({ id: 'bed', label: 'Bed', shape: 'rectangle', defaultWidth: 90, defaultHeight: 60 });
planner.registerFurniture({ id: 'chair', label: 'Chair', shape: 'rectangle', defaultWidth: 25, defaultHeight: 25 });

// Storage furniture
planner.registerFurniture({ id: 'wardrobe', label: 'Wardrobe', shape: 'rectangle', defaultWidth: 60, defaultHeight: 90 });
planner.registerFurniture({ id: 'bookshelf', label: 'Bookshelf', shape: 'rectangle', defaultWidth: 80, defaultHeight: 30 });
planner.registerFurniture({ id: 'cabinet', label: 'Cabinet', shape: 'rectangle', defaultWidth: 50, defaultHeight: 40 });
planner.registerFurniture({ id: 'dresser', label: 'Dresser', shape: 'rectangle', defaultWidth: 60, defaultHeight: 45 });
planner.registerFurniture({ id: 'sideboard', label: 'Sideboard', shape: 'rectangle', defaultWidth: 100, defaultHeight: 35 });
planner.registerFurniture({ id: 'shelf-unit', label: 'Shelf Unit', shape: 'rectangle', defaultWidth: 70, defaultHeight: 30 });
planner.registerFurniture({ id: 'chest', label: 'Chest', shape: 'rectangle', defaultWidth: 50, defaultHeight: 35 });
planner.registerFurniture({ id: 'utility-rack', label: 'Utility Rack', shape: 'rectangle', defaultWidth: 90, defaultHeight: 40 });

// Wire toolbar buttons
function setActiveTool(toolName: string, options?: Record<string, unknown>) {
  planner.setTool(toolName as any, options);
  // Update active button styling
  document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.querySelector(
    `[data-tool="${toolName}"]${options ? `[data-type="${(options as any).typeId || (options as any).type}"]` : ''}`,
  );
  activeBtn?.classList.add('active');
}

// Tool buttons
document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tool = (btn as HTMLElement).dataset.tool!;
    const type = (btn as HTMLElement).dataset.type;
    if (tool === 'furniture') {
      setActiveTool(tool, { typeId: type });
    } else if (tool === 'opening') {
      setActiveTool(tool, { type });
    } else {
      setActiveTool(tool);
    }
  });
});

// Undo/Redo — use the public API directly
document.getElementById('undo')?.addEventListener('click', () => {
  planner.undo();
});
document.getElementById('redo')?.addEventListener('click', () => {
  planner.redo();
});

// Mode toggle
document.getElementById('mode-edit')?.addEventListener('click', () => {
  planner.setMode('edit');
  document.getElementById('mode-edit')?.classList.add('active');
  document.getElementById('mode-view')?.classList.remove('active');
});
document.getElementById('mode-view')?.addEventListener('click', () => {
  planner.setMode('view');
  document.getElementById('mode-view')?.classList.add('active');
  document.getElementById('mode-edit')?.classList.remove('active');
});

// Events
planner.on('select', (data) => {
  console.log('Selected:', data);
});

planner.on('change', () => {
  // Auto-save to localStorage
  try {
    localStorage.setItem('floor-plan-data', JSON.stringify(planner.toJSON()));
  } catch (e) { /* ignore */ }
});

// Restore from localStorage on load
try {
  const saved = localStorage.getItem('floor-plan-data');
  if (saved) {
    planner.loadJSON(JSON.parse(saved));
  }
} catch (e) { /* ignore */ }

// Set default tool
setActiveTool('select');

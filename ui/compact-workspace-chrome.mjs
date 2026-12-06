// Move existing controls, never clone stateful inputs or palette listeners.
export function compactWorkspaceChrome({ top, paletteSummary, palettePickerSection, projectInfo, projectPanel, brandSelector, availableButton }) {
  const identity=top.querySelector('.ws-project-identity');
  const name=projectInfo.querySelector('#ws-project-name');
  const creator=projectInfo.querySelector('#ws-project-creator');
  if(identity&&name&&creator){
    identity.append(name,creator);
    identity.classList.add('ws-compact-project-identity');
    name.placeholder='作品名称';creator.placeholder='创作者昵称';
  }
  projectInfo.hidden=true;projectInfo.classList.add('ws-retired-project-info');
  projectPanel.hidden=true;
  // Keep the mobile close action, but remove its redundant heading text.
  const heading=paletteSummary.querySelector('h2');
  const close=heading?.querySelector('.ws-summary-mobile-close');
  if(heading){heading.replaceChildren(...(close?[close]:[]));heading.hidden=!close;}
  palettePickerSection.querySelector('h3')?.remove();
  palettePickerSection.setAttribute('data-ws-no-disclosure','');
  if(brandSelector&&availableButton)availableButton.before(brandSelector);
  for(const selector of ['#ws-available-open','#ws-available-count','#ws-color-search','#ws-picker-count']){
    const node=palettePickerSection.querySelector(selector);if(node)node.hidden=true;
  }
  brandSelector?.classList.add('ws-inline-palette-selector');
}

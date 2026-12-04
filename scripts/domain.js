(function initializeDomain(global) {
  function workItemType(item) {
    return String(item?.fields?.['System.WorkItemType'] || '').trim();
  }

  function isWorkItemType(item, typeName) {
    return workItemType(item) === typeName;
  }

  function workItemState(item) {
    return String(item?.fields?.['System.State'] || '').trim();
  }

  function workItemStateLower(item) {
    return workItemState(item).toLowerCase();
  }

  function workItemProject(item, fallback = 'Okant') {
    return String(item?.fields?.['System.TeamProject'] || item?.fields?.['System.AreaPath'] || fallback).split('\\')[0];
  }

  function workItemParentId(item) {
    return item?.fields?.['System.Parent'] || null;
  }

  function workItemEffort(item) {
    return item?.fields?.['Microsoft.VSTS.Scheduling.Effort']
      ?? item?.fields?.['Microsoft.VSTS.Scheduling.StoryPoints']
      ?? null;
  }

  function workItemOriginalEstimate(item) {
    return item?.fields?.['Microsoft.VSTS.Scheduling.OriginalEstimate']
      ?? item?.fields?.['Microsoft.VSTS.Scheduling.Effort']
      ?? item?.fields?.['Microsoft.VSTS.Scheduling.StoryPoints']
      ?? null;
  }

  global.DevOpsDomain = Object.freeze({
    workItemType,
    isWorkItemType,
    workItemState,
    workItemStateLower,
    workItemProject,
    workItemParentId,
    workItemEffort,
    workItemOriginalEstimate,
  });
})(window);
// RAP Action(confirmSelection)을 대신하는 Mock 구현. 실제 백엔드 연결 시 필요 없다.
// 선택한 Detail의 집계를 Master 결과 필드에 반영하고 상태를 '확정'으로 바꾼다. (목업 임시 매핑)
const CONFIRMED = { Status: "C", StatusText: "확정", StatusCriticality: 3 };

module.exports = {
    executeAction: async function (actionDefinition, actionData, keys, odataRequest) {
        if (actionDefinition.name !== "confirmSelection") {
            return undefined;
        }
        const plain = (value) => String(value).replace(/'/g, "");
        const masterId = plain(keys.ID);

        // Draft(편집 모드)에서만 확정한다. Cancel 시 Draft와 함께 폐기된다.
        if (plain(keys.IsActiveEntity) !== "false") {
            this.throwError("Selection can only be confirmed in edit mode", 400);
        }
        const detailIds = String(actionData?.DetailIDs ?? "")
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean);
        if (!detailIds.length) {
            this.throwError("No detail selected", 400);
        }

        // 모든 Detail은 현재 Master의 Draft 행이어야 한다.
        const details = await this.base.getEntityInterface("Details");
        const allDetails = await details.getAllEntries(odataRequest);
        const selected = detailIds.map((id) => allDetails.find((d) => d.ID === id && d.IsActiveEntity === false));
        if (selected.some((d) => !d || d.MasterID !== masterId)) {
            this.throwError("Selected details do not belong to the master", 400);
        }

        // 재확정 시 이전 결과를 대체한다(누적하지 않는다).
        await this.base.updateEntry(
            { ID: masterId, IsActiveEntity: false },
            {
                ...CONFIRMED,
                ConfirmedCount: selected.length,
                ConfirmedQuantity: selected.reduce((sum, d) => sum + Number(d.Quantity), 0)
            },
            odataRequest
        );
        return undefined;
    }
};

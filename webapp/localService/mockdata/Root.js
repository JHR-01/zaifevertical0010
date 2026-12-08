// RAP Action(createItem)을 대신하는 Mock 구현. 실제 백엔드 연결 시 필요 없다.
module.exports = {
    executeAction: async function (actionDefinition, actionData, keys, odataRequest) {
        if (actionDefinition.name !== "createItem") {
            return this.base.executeAction?.(actionDefinition, actionData, keys, odataRequest);
        }
        // Draft(편집 모드)에서만 생성한다. Cancel 시 Draft와 함께 폐기된다.
        if (String(keys.IsActiveEntity) !== "false") {
            this.throwError("Items can only be created in edit mode", 400);
        }

        const items = await this.base.getEntityInterface("Items");
        const all = await items.getAllEntries(odataRequest);
        const next = all.reduce((max, item) => Math.max(max, Number(item.ID.replace(/\D/g, ""))), 0) + 1;
        const id = "I" + String(next).padStart(4, "0");

        await items.addEntry(
            {
                ID: id,
                RootID: String(keys.ID).replace(/'/g, ""),
                Name: "New item " + next,
                CreatedAt: new Date().toISOString(),
                IsActiveEntity: false,
                HasActiveEntity: false,
                HasDraftEntity: false
            },
            odataRequest
        );
        return undefined;
    }
};

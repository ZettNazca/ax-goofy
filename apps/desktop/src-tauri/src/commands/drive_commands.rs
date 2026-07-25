use serde::Serialize;
use sysinfo::Disks;

/// 挂载点信息
#[derive(Serialize)]
pub struct MountPoint {
    pub path: String,
}

/// 驱动器/磁盘信息，兼容前端 DeviceInfo 接口
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveInfo {
    pub device: String,
    pub description: String,
    pub size: u64,
    pub mountpoints: Vec<MountPoint>,
    pub is_system: bool,
    pub is_removable: bool,
}

/// 列出系统中所有已挂载的磁盘驱动器
#[tauri::command]
pub fn list_drives() -> Vec<DriveInfo> {
    let disks = Disks::new_with_refreshed_list();

    disks
        .iter()
        .map(|disk| {
            let mount_path = disk.mount_point().to_string_lossy().to_string();
            let device_name = disk.name().to_string_lossy().to_string();
            let fs_type =
                String::from_utf8_lossy(disk.file_system().as_encoded_bytes()).to_string();
            let is_removable = disk.is_removable();

            DriveInfo {
                device: device_name.clone(),
                description: format!("{} ({})", device_name, fs_type),
                size: disk.total_space(),
                mountpoints: vec![MountPoint { path: mount_path }],
                is_system: !is_removable,
                is_removable,
            }
        })
        .collect()
}

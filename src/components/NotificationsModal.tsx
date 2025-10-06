import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Bell, CheckCircle2, AlertCircle, Info, Check, MessageSquare } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const NotificationsModal = ({ open, onOpenChange }: NotificationsModalProps) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      fetchNotifications();
    }

    // Realtime subscription
    const channel = supabase
      .channel('notifications-realtime')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'notifications' 
      }, (payload) => {
        console.log('Notification change:', payload);
        fetchNotifications();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [open]);

  const fetchNotifications = async () => {
    setLoading(true);
    const user = (await supabase.auth.getUser()).data.user;
    
    if (!user) {
      setLoading(false);
      return;
    }

    const { data: userRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .single();

    const { data } = await supabase
      .from("notifications")
      .select("*")
      .or(`role.eq.${userRole?.role},user_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(20);

    setNotifications(data || []);
    setLoading(false);
  };

  const markAsRead = async (id: string) => {
    // Atualização otimista
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, is_read: true } : n)
    );
    
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length > 0) {
      await supabase.from("notifications").update({ is_read: true }).in("id", unreadIds);
      fetchNotifications();
    }
  };

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    
    // Se for uma notificação de mensagem, redireciona para o chat
    if (notification.title.includes("Nova mensagem")) {
      onOpenChange(false);
      navigate("/chat");
    }
  };

  const getIcon = (type: string, isRead: boolean) => {
    if (isRead) {
      return <Check className="h-5 w-5 text-green-500 animate-pulse" />;
    }
    
    switch (type) {
      case "success":
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case "error":
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Info className="h-5 w-5 text-blue-500" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <div className="flex justify-between items-center">
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notificações
            </DialogTitle>
            {notifications.some((n) => !n.is_read) && (
              <Button size="sm" variant="ghost" onClick={markAllAsRead} className="rounded-xl">
                Marcar todas como lidas
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="space-y-3">
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Carregando...</p>
          ) : notifications.length === 0 ? (
            <div className="text-center py-12">
              <Bell className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-lg text-muted-foreground">Nenhuma notificação</p>
            </div>
          ) : (
            notifications.map((notification) => {
              const isMessageNotification = notification.title.includes("Nova mensagem");
              
              return (
                <Card
                  key={notification.id}
                  className={cn(
                    "rounded-xl cursor-pointer transition-all duration-300 animate-fade-in",
                    !notification.is_read 
                      ? "border-primary bg-primary/5 hover:shadow-md" 
                      : "hover:bg-muted/50"
                  )}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <CardContent className="pt-4">
                    <div className="flex gap-3">
                      <div className={cn(
                        "transition-all duration-300",
                        notification.is_read && "scale-110"
                      )}>
                        {getIcon(notification.type, notification.is_read)}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-1">
                          <h4 className={cn(
                            "font-semibold transition-all",
                            !notification.is_read && "text-primary"
                          )}>
                            {notification.title}
                          </h4>
                          <div className="flex gap-2 items-center">
                            {!notification.is_read && (
                              <Badge variant="default" className="animate-pulse">
                                Nova
                              </Badge>
                            )}
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{notification.message}</p>
                        <div className="flex justify-between items-center">
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(notification.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </p>
                          {isMessageNotification && (
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-7 text-xs gap-1 hover:bg-primary/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenChange(false);
                                navigate("/chat");
                              }}
                            >
                              <MessageSquare className="h-3 w-3" />
                              Ver no Chat
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default NotificationsModal;
